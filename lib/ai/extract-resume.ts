// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Sends resume text to the configured model provider and returns a typed,
// validated profile. Server-only. Logs only metadata, never resume text.

import { z } from "zod";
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
} from "@/lib/ai/provider";
import { resumeProfileSchema, type ResumeProfileData } from "@/lib/ai/resume-schema";

export const MAX_RESUME_MODEL_CHARS = 16_000;

export type ResumeExtractFailureReason =
  | "empty-text"
  | ProviderFailureReason
  | "invalid-json"
  | "schema-error";

export interface ResumeExtractionLogEvent {
  model?: string;
  attempt: number;
  outcome: "success" | "invalid-json" | "schema-error" | "provider-error";
  latencyMs: number;
  usage?: ProviderUsage;
  reason?: ResumeExtractFailureReason;
}

export interface ExtractResumeOptions {
  env: NodeJS.ProcessEnv;
  complete?: (request: ProviderRequest) => Promise<ProviderResponse>;
  log?: (event: ResumeExtractionLogEvent) => void;
  textLimit?: number;
  now?: () => number;
}

export type ExtractResumeResult =
  | { ok: true; data: ResumeProfileData; model: string; usage?: ProviderUsage }
  | { ok: false; reason: ResumeExtractFailureReason; message: string; retried: boolean; model?: string };

export const RESUME_SYSTEM_PROMPT = `You extract a structured candidate profile from resume text.
Return only one JSON object. Do not add text outside the JSON.
The object has exactly these keys: summary, degree, college, graduationYear, cgpa, skills, interests, careerGoals, preferredLocation, education, experience, projects, certifications, links.
Rules:
- Use only facts present in the resume text. Never invent degrees, employers, dates, numbers, links, or skills.
- If a value is missing, use null for nullable fields and [] for arrays.
- graduationYear is a 4-digit integer year or null. cgpa is a number on a 10-point scale or null; if the resume states a different scale, leave cgpa null and mention it in summary.
- degree is the highest degree in progress or completed (for example "B.Tech Computer Science").
- college is the institution name for that degree.
- skills: concise technical and professional skills, up to 30 items.
- interests: topics the candidate shows interest in through projects, activities, or summary.
- careerGoals: a short goal statement inferred only from the resume's stated objective; otherwise null.
- preferredLocation: a location explicitly stated in the resume; otherwise null.
- education items have keys: degree, institution, startYear, endYear, details. Use empty strings when a part is absent.
- experience items have keys: role, organization, dates, description. Include internships, part-time work, and research.
- projects items have keys: name, technologies (comma-separated string), description.
- certifications items have keys: name, issuer, year.
- links has keys: portfolio, linkedin, github, website. Use null when absent.
- summary is a two-sentence factual summary of the candidate, or null.`;

export function buildResumeUserPrompt(text: string, limit: number = MAX_RESUME_MODEL_CHARS): string {
  const trimmed = text.slice(0, Math.max(1, limit));
  return `Extract the candidate profile from the resume text between the triple quotes.\n\n"""\n${trimmed}\n"""`;
}

function defaultLog(event: ResumeExtractionLogEvent): void {
  console.info(JSON.stringify({ event: "ai_resume_extraction", ...event }));
}

function stripCodeFence(value: string): string {
  const trimmed = value.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

function failure(
  reason: ResumeExtractFailureReason,
  message: string,
  retried: boolean,
  model?: string,
): ExtractResumeResult {
  return { ok: false, reason, message, retried, ...(model ? { model } : {}) };
}

const RESUME_JSON_SCHEMA = z.toJSONSchema(resumeProfileSchema) as Record<string, unknown>;

function resumeResponseFormat(env: NodeJS.ProcessEnv): ProviderResponseFormat | undefined {
  if (!isJsonSchemaOutputEnabled(env)) return undefined;
  return {
    type: "json_schema",
    json_schema: {
      name: "resume_profile",
      strict: true,
      schema: RESUME_JSON_SCHEMA,
    },
  };
}

export async function extractResumeProfile(
  resumeText: string,
  options: ExtractResumeOptions,
): Promise<ExtractResumeResult> {
  const text = (resumeText ?? "").trim();
  if (!text) {
    return failure("empty-text", "There is no resume text to parse.", false);
  }

  const complete =
    options.complete ?? ((request: ProviderRequest) => callProvider(request, { env: options.env }));
  const log = options.log ?? defaultLog;
  const now = options.now ?? (() => Date.now());
  const limit = options.textLimit ?? MAX_RESUME_MODEL_CHARS;
  const messages: ChatMessage[] = [
    { role: "system", content: RESUME_SYSTEM_PROMPT },
    { role: "user", content: buildResumeUserPrompt(text, limit) },
  ];

  let lastFailure: ExtractResumeResult | null = null;
  const responseFormat = resumeResponseFormat(options.env);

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
      return failure(reason, message, attempt > 1);
    }

    const model = response.model;
    const usage = response.usage;
    const rawContent = stripCodeFence(response.content ?? "");
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawContent);
    } catch {
      log({ model, attempt, outcome: "invalid-json", latencyMs: now() - startedAt, usage, reason: "invalid-json" });
      lastFailure = failure("invalid-json", "The model answer was not valid JSON.", attempt > 1, model);
      messages.push({ role: "assistant", content: response.content });
      messages.push({ role: "user", content: "Your answer was not valid JSON. Return only one valid JSON object that matches the required schema." });
      continue;
    }

    const parsed = resumeProfileSchema.safeParse(parsedJson);
    if (!parsed.success) {
      log({ model, attempt, outcome: "schema-error", latencyMs: now() - startedAt, usage, reason: "schema-error" });
      lastFailure = failure(
        "schema-error",
        "The model answer did not match the resume profile schema.",
        attempt > 1,
        model,
      );
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content: "Your answer did not match the required JSON schema. Include every required key with the correct types and return only one valid JSON object.",
      });
      continue;
    }

    log({ model, attempt, outcome: "success", latencyMs: now() - startedAt, usage });
    return { ok: true, data: parsed.data, model, ...(usage ? { usage } : {}) };
  }

  return lastFailure ?? failure("schema-error", "Resume parsing failed.", true);
}
