// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Turns page text into validated opportunity fields with evidence quotes.
// Pure server code: no database writes and no UI work. Any failure returns a
// typed result so the caller can fall back to the manual form.

import { isValidTimeZone, zonedDateTimeLocalToUtc } from "@/lib/deadline";
import {
  opportunitySchema,
  type CategoryValue,
} from "@/lib/validators/opportunity";
import { extractionAnswerSchema, type Confidence, type ExtractionAnswer } from "./extraction-schema";
import {
  callProvider,
  ProviderError,
  type ChatMessage,
  type ProviderFailureReason,
  type ProviderRequest,
  type ProviderResponse,
  type ProviderUsage,
} from "./provider";

export const MAX_MODEL_TEXT_CHARS = 12000;
export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export type ExtractionField =
  | "title"
  | "organization"
  | "category"
  | "deadline"
  | "deadlineTimezone"
  | "eligibility"
  | "requiredDocuments"
  | "stipendOrPrize"
  | "location"
  | "isRemote";

export interface ExtractedFields {
  title: string | null;
  organization: string | null;
  category: CategoryValue | null;
  /** Wall-clock local time, for example "2026-12-20T23:59", or a date only. */
  deadline: string | null;
  deadlineTimezone: string;
  eligibility: string | null;
  requiredDocuments: string[];
  stipendOrPrize: string | null;
  location: string | null;
  isRemote: boolean | null;
}

export interface FieldEvidence {
  quote: string;
  confidence: Confidence;
}

export type ExtractFailureReason =
  | "empty-text"
  | ProviderFailureReason
  | "invalid-json"
  | "schema-error";

export interface ExtractSuccess {
  ok: true;
  fields: ExtractedFields;
  evidence: Partial<Record<ExtractionField, FieldEvidence>>;
  /** Confidence level per field, taken from the model answer. */
  confidence: Record<ExtractionField, Confidence>;
  droppedFields: ExtractionField[];
  model: string;
  usage?: ProviderUsage;
}

export interface ExtractFailure {
  ok: false;
  reason: ExtractFailureReason;
  message: string;
  retried: boolean;
  model?: string;
  usage?: ProviderUsage;
}

export type ExtractOpportunityResult = ExtractSuccess | ExtractFailure;

export interface ExtractionLogEvent {
  model?: string;
  attempt: number;
  outcome: "success" | "invalid-json" | "schema-error" | "provider-error";
  latencyMs: number;
  usage?: ProviderUsage;
  reason?: ExtractFailureReason;
}

export interface ExtractOpportunityOptions {
  /** Override the model call (tests). */
  complete?: (request: ProviderRequest) => Promise<ProviderResponse>;
  /** Override the log sink. Defaults to one JSON line on console.info. */
  log?: (event: ExtractionLogEvent) => void;
  textLimit?: number;
  now?: () => number;
}

export const EXTRACTION_SYSTEM_PROMPT = `You extract opportunity details from a web page.
Return only one JSON object. Do not add text outside the JSON.
The object has exactly these keys: title, organization, category, deadline, deadlineTimezone, eligibility, requiredDocuments, stipendOrPrize, location, isRemote.
Each key is an object: {"value": ..., "evidence": "...", "confidence": "high" | "medium" | "low"}.
Rules:
- evidence is a short quote copied from the page text that supports the value. If no quote supports the value, set value to null and evidence to null.
- Never guess. If a field is missing or unclear, use null.
- category must be one of INTERNSHIP, JOB, HACKATHON, COMPETITION.
- deadline is the local wall-clock time written on the page in ISO 8601 form, for example "2026-12-20T23:59" or "2026-12-20". Do not convert it to UTC. If no clear date is on the page, use null.
- deadlineTimezone is the IANA time zone named on the page or implied by the event location, for example "Asia/Kolkata" or "UTC". Use "Asia/Kolkata" when the page gives no hint.
- requiredDocuments is an array of strings. Use [] when the page lists none.
- isRemote is true or false when the page says so, else null.
- confidence is "high" when the quote states the value directly, "medium" when the quote implies it, and "low" when it is a weak hint.
- If a field is unclear, prefer confidence "low" over a guess.`;

export function buildUserPrompt(text: string, limit: number = MAX_MODEL_TEXT_CHARS): string {
  const trimmed = text.slice(0, Math.max(1, limit));
  return `Extract the opportunity details from the page text between the triple quotes.\n\n"""\n${trimmed}\n"""`;
}

function defaultLog(event: ExtractionLogEvent): void {
  console.info(JSON.stringify({ event: "ai_extraction", ...event }));
}

function toFailure(
  reason: ExtractFailureReason,
  message: string,
  retried: boolean,
  model?: string,
  usage?: ProviderUsage,
): ExtractFailure {
  return { ok: false, reason, message, retried, ...(model ? { model } : {}), ...(usage ? { usage } : {}) };
}

function normalizeDeadline(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  if (match[4] !== undefined) {
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = match[6] !== undefined ? Number(match[6]) : 0;
    if (hour > 23 || minute > 59 || second > 59) return null;
    return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function hasText(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function buildResult(answer: ExtractionAnswer, model: string, usage?: ProviderUsage): ExtractSuccess {
  const evidence: Partial<Record<ExtractionField, FieldEvidence>> = {};
  const droppedFields: ExtractionField[] = [];

  // Returns the usable value, or null when the value is missing or lacks evidence.
  function accept<T>(
    field: ExtractionField,
    rawValue: T | null,
    rawEvidence: string | null,
    confidence: Confidence,
    isEmpty: (value: T) => boolean,
  ): T | null {
    if (rawValue === null || isEmpty(rawValue)) {
      return null;
    }
    if (!hasText(rawEvidence)) {
      droppedFields.push(field);
      return null;
    }
    evidence[field] = { quote: rawEvidence.trim(), confidence };
    return rawValue;
  }

  const noEmpty = () => false;

  const title = accept<string>("title", answer.title.value, answer.title.evidence, answer.title.confidence, (v) => v.trim() === "");
  const organization = accept<string>(
    "organization",
    answer.organization.value,
    answer.organization.evidence,
    answer.organization.confidence,
    (v) => v.trim() === "",
  );
  const category = accept<CategoryValue>(
    "category",
    answer.category.value as CategoryValue | null,
    answer.category.evidence,
    answer.category.confidence,
    noEmpty,
  );

  const rawDeadline = answer.deadline.value;
  let deadline: string | null = null;
  if (rawDeadline && rawDeadline.trim() !== "") {
    if (!hasText(answer.deadline.evidence)) {
      droppedFields.push("deadline");
    } else {
      const normalized = normalizeDeadline(rawDeadline);
      if (normalized) {
        deadline = normalized;
        evidence.deadline = {
          quote: answer.deadline.evidence.trim(),
          confidence: answer.deadline.confidence,
        };
      } else {
        droppedFields.push("deadline");
      }
    }
  }

  let deadlineTimezone = DEFAULT_TIMEZONE;
  const rawTimezone = answer.deadlineTimezone.value?.trim();
  if (rawTimezone && rawTimezone !== "") {
    if (!isValidTimeZone(rawTimezone)) {
      droppedFields.push("deadlineTimezone");
    } else if (!hasText(answer.deadlineTimezone.evidence)) {
      droppedFields.push("deadlineTimezone");
    } else {
      deadlineTimezone = rawTimezone;
      evidence.deadlineTimezone = {
        quote: answer.deadlineTimezone.evidence.trim(),
        confidence: answer.deadlineTimezone.confidence,
      };
    }
  }

  const eligibility = accept<string>(
    "eligibility",
    answer.eligibility.value,
    answer.eligibility.evidence,
    answer.eligibility.confidence,
    (v) => v.trim() === "",
  );

  let requiredDocuments: string[] = [];
  const rawDocuments = answer.requiredDocuments.value ?? [];
  if (rawDocuments.length > 0) {
    if (!hasText(answer.requiredDocuments.evidence)) {
      droppedFields.push("requiredDocuments");
    } else {
      requiredDocuments = rawDocuments.map((item) => item.trim()).filter(Boolean);
      if (requiredDocuments.length > 0) {
        evidence.requiredDocuments = {
          quote: answer.requiredDocuments.evidence.trim(),
          confidence: answer.requiredDocuments.confidence,
        };
      }
    }
  }

  const stipendOrPrize = accept<string>(
    "stipendOrPrize",
    answer.stipendOrPrize.value,
    answer.stipendOrPrize.evidence,
    answer.stipendOrPrize.confidence,
    (v) => v.trim() === "",
  );
  const location = accept<string>(
    "location",
    answer.location.value,
    answer.location.evidence,
    answer.location.confidence,
    (v) => v.trim() === "",
  );
  const isRemote = accept<boolean>(
    "isRemote",
    answer.isRemote.value,
    answer.isRemote.evidence,
    answer.isRemote.confidence,
    noEmpty,
  );

  return {
    ok: true,
    fields: {
      title,
      organization,
      category,
      deadline,
      deadlineTimezone,
      eligibility,
      requiredDocuments,
      stipendOrPrize,
      location,
      isRemote,
    },
    evidence,
    confidence: {
      title: answer.title.confidence,
      organization: answer.organization.confidence,
      category: answer.category.confidence,
      deadline: answer.deadline.confidence,
      deadlineTimezone: answer.deadlineTimezone.confidence,
      eligibility: answer.eligibility.confidence,
      requiredDocuments: answer.requiredDocuments.confidence,
      stipendOrPrize: answer.stipendOrPrize.confidence,
      location: answer.location.confidence,
      isRemote: answer.isRemote.confidence,
    },
    droppedFields,
    model,
    ...(usage ? { usage } : {}),
  };
}

// Same rules as the manual form, but every field is optional because the model
// may return only some fields. Malformed answers fail here and never reach the form.
export const extractedOpportunitySchema = opportunitySchema.partial();

/**
 * Validates extracted fields against the shared opportunity Zod schema.
 * Returns false when a value breaks the schema rules (for example a bad
 * category or a deadline that cannot become a Date).
 */
export function passesOpportunitySchema(fields: ExtractedFields): boolean {
  const candidate: Record<string, unknown> = {
    deadlineTimezone: fields.deadlineTimezone,
    requiredDocuments: fields.requiredDocuments,
  };
  if (fields.title !== null) candidate.title = fields.title;
  if (fields.organization !== null) candidate.organization = fields.organization;
  if (fields.category !== null) candidate.category = fields.category;
  if (fields.eligibility !== null) candidate.eligibility = fields.eligibility;
  if (fields.stipendOrPrize !== null) candidate.stipendOrPrize = fields.stipendOrPrize;
  if (fields.location !== null) candidate.location = fields.location;
  if (fields.isRemote !== null) candidate.isRemote = fields.isRemote;
  if (fields.deadline !== null) {
    const deadline = zonedDateTimeLocalToUtc(fields.deadline, fields.deadlineTimezone);
    if (!deadline) return false;
    candidate.deadline = deadline;
  }
  return extractedOpportunitySchema.safeParse(candidate).success;
}

function stripCodeFence(content: string): string {
  const trimmed = content.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function extractOpportunity(
  pageText: string,
  options: ExtractOpportunityOptions = {},
): Promise<ExtractOpportunityResult> {
  const text = (pageText ?? "").trim();
  if (!text) {
    return toFailure("empty-text", "There is no page text to extract from.", false);
  }

  const complete = options.complete ?? ((request: ProviderRequest) => callProvider(request));
  const log = options.log ?? defaultLog;
  const now = options.now ?? (() => Date.now());
  const limit = options.textLimit ?? MAX_MODEL_TEXT_CHARS;

  const messages: ChatMessage[] = [
    { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
    { role: "user", content: buildUserPrompt(text, limit) },
  ];

  let lastFailure: ExtractFailure | null = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const startedAt = now();
    let response: ProviderResponse;
    try {
      response = await complete({ messages: [...messages], temperature: 0 });
    } catch (error) {
      const reason: ProviderFailureReason = error instanceof ProviderError ? error.reason : "network-error";
      const message = error instanceof ProviderError ? error.message : "The model call failed.";
      log({ attempt, outcome: "provider-error", latencyMs: now() - startedAt, reason });
      return toFailure(reason, message, attempt > 1);
    }

    const model = response.model;
    const usage = response.usage;
    const rawContent = stripCodeFence(response.content ?? "");

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawContent);
    } catch {
      log({ model, attempt, outcome: "invalid-json", latencyMs: now() - startedAt, usage, reason: "invalid-json" });
      lastFailure = toFailure("invalid-json", "The model answer was not valid JSON.", attempt > 1, model, usage);
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content: "Your answer was not valid JSON. Return only one valid JSON object that matches the required schema.",
      });
      continue;
    }

    const parsed = extractionAnswerSchema.safeParse(parsedJson);
    if (!parsed.success) {
      log({ model, attempt, outcome: "schema-error", latencyMs: now() - startedAt, usage, reason: "schema-error" });
      lastFailure = toFailure(
        "schema-error",
        "The model answer did not match the required schema.",
        attempt > 1,
        model,
        usage,
      );
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content:
          "Your answer did not match the required JSON schema (every field must have value, evidence, and confidence). Return only one valid JSON object.",
      });
      continue;
    }

    const built = buildResult(parsed.data, model, usage);
    if (!passesOpportunitySchema(built.fields)) {
      log({ model, attempt, outcome: "schema-error", latencyMs: now() - startedAt, usage, reason: "schema-error" });
      lastFailure = toFailure(
        "schema-error",
        "The model answer did not pass opportunity validation.",
        attempt > 1,
        model,
        usage,
      );
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content:
          "Your answer did not pass validation. Check the category, deadline, timezone, and field types. Return only one valid JSON object.",
      });
      continue;
    }

    log({ model, attempt, outcome: "success", latencyMs: now() - startedAt, usage });
    return built;
  }

  return lastFailure ?? toFailure("schema-error", "Extraction failed.", true);
}
