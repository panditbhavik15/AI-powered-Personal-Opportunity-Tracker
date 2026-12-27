// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Turns page text into validated opportunity fields with evidence quotes.
// Pure server code: no database writes and no UI work. Any failure returns a
// typed result so the caller can fall back to the manual form.

import { z } from "zod";
import { isValidTimeZone } from "@/lib/deadline";
import {
  type CategoryValue,
} from "@/lib/validators/opportunity";
import { extractionAnswerSchema, type Confidence, type ExtractionAnswer } from "./extraction-schema";
import {
  callProvider,
  isJsonSchemaOutputEnabled,
  ProviderError,
  type ChatMessage,
  type ProviderFailureReason,
  type ProviderRequest,
  type ProviderResponse,
  type ProviderResponseFormat,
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
  /** Environment used for the model provider config. Required in the real pipeline; the action supplies it. */
  env: NodeJS.ProcessEnv;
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
- category must be one of INTERNSHIP, JOB, HACKATHON, COMPETITION, SCHOLARSHIP, RESEARCH, FELLOWSHIP, CAREER_PROGRAM.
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

const EXTRACTION_JSON_SCHEMA = z.toJSONSchema(extractionAnswerSchema) as Record<string, unknown>;

function extractionResponseFormat(
  env: NodeJS.ProcessEnv,
): ProviderResponseFormat | undefined {
  if (!isJsonSchemaOutputEnabled(env)) return undefined;
  return {
    type: "json_schema",
    json_schema: {
      name: "opportunity_extraction",
      strict: true,
      schema: EXTRACTION_JSON_SCHEMA,
    },
  };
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

function looksLikeIsoDeadline(value: string): boolean {
  // Keep the extraction step out of full form validation. It accepts only the
  // formats the review step can round-trip (date-only or T+HH:mm), as the model
  // prompt requests. Seconds, spaces, and other variants are dropped so the
  // review never sees a value it cannot validate.
  return /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value.trim());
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
    } else if (!looksLikeIsoDeadline(rawDeadline)) {
      droppedFields.push("deadline");
    } else {
      deadline = rawDeadline.trim();
      evidence.deadline = {
        quote: answer.deadline.evidence.trim(),
        confidence: answer.deadline.confidence,
      };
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
    droppedFields,
    model,
    ...(usage ? { usage } : {}),
  };
}


function stripCodeFence(content: string): string {
  const trimmed = content.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function extractOpportunity(
  pageText: string,
  options: ExtractOpportunityOptions,
): Promise<ExtractOpportunityResult> {
  const text = (pageText ?? "").trim();
  if (!text) {
    return toFailure("empty-text", "There is no page text to extract from.", false);
  }

  const complete =
    options.complete ??
    ((request: ProviderRequest) =>
      callProvider(request, { env: options.env }));
  const log = options.log ?? defaultLog;
  const now = options.now ?? (() => Date.now());
  const limit = options.textLimit ?? MAX_MODEL_TEXT_CHARS;

  const messages: ChatMessage[] = [
    { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
    { role: "user", content: buildUserPrompt(text, limit) },
  ];

  let lastFailure: ExtractFailure | null = null;
  const responseFormat = extractionResponseFormat(options.env);

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const startedAt = now();
    let response: ProviderResponse;
    try {
      response = await complete({
        messages: [...messages],
        temperature: 0,
        ...(responseFormat ? { responseFormat } : {}),
      });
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

    log({ model, attempt, outcome: "success", latencyMs: now() - startedAt, usage });
    return built;
  }

  return lastFailure ?? toFailure("schema-error", "Extraction failed.", true);
}
