// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Pure helpers for the AI import review step.
// They turn extracted fields into form values plus per-field status markers,
// and validate the values with the same Zod schema as the manual form.

import { utcToZonedDateTimeLocal, zonedDateTimeLocalToUtc } from "@/lib/deadline";
import { opportunitySchema } from "@/lib/validators/opportunity";
import type { Confidence } from "./extraction-schema";
import type { ExtractedFields, ExtractionField, FieldEvidence } from "./extract-opportunity";

export const AI_IMPORT_RATE_LIMIT = 5;
export const AI_IMPORT_RATE_WINDOW_MS = 10 * 60 * 1000;
export const AI_PRIVACY_NOTE = "We send only the page text to the model.";

export type ImportFieldKey =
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

export type ReviewStatus = "extracted" | "empty" | "needs check";

export interface FieldReviewInfo {
  status: ReviewStatus;
  evidence?: string;
  confidence?: Confidence;
  note?: string;
}

export type FieldReviewMap = Partial<Record<ImportFieldKey, FieldReviewInfo>>;

export interface ImportReviewValues {
  sourceUrl: string;
  sourceText: string;
  title: string;
  organization: string;
  category: string;
  deadline: string;
  deadlineTimezone: string;
  location: string;
  isRemote: boolean;
  stipendOrPrize: string;
  eligibility: string;
  requiredDocuments: string;
}

export interface ImportReviewInput {
  fields: ExtractedFields;
  evidence: Partial<Record<ExtractionField, FieldEvidence>>;
  droppedFields: ExtractionField[];
  model: string;
  sourceUrl: string;
  sourceText: string;
}

export interface ImportReviewResult {
  modelName: string;
  fields: FieldReviewMap;
  values: ImportReviewValues;
}

export function isAiExtractionEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.AI_EXTRACTION_ENABLED ?? "").trim().toLowerCase() === "true";
}

/** True when the server has any accepted model key for the extraction step. */
export function isAiKeyConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    (env.AI_PROVIDER_API_KEY ?? "").trim() || (env.GEMINI_API_KEY ?? "").trim(),
  );
}

/**
 * Short notice shown when AI extraction is skipped because no accepted model
 * key is configured on the server. Keep the wording key-agnostic because the
 * provider accepts more than one key.
 */
export const AI_KEY_MISSING_NOTE =
  "AI extraction is off because no model API key is configured on the server. Fill in the manual form below.";

const DROPPED_NOTE = "The model found a value, but no clear quote supports it. Check the page.";
const LOW_CONFIDENCE_NOTE = "The quote is a weak match. Check this value.";
const DATE_ONLY_NOTE = "The page gives a date but no time. The time is set to 23:59. Check it.";
const INVALID_NOTE = "The extracted value did not pass the form checks. Enter it again.";

function clearValue(values: ImportReviewValues, key: string): void {
  switch (key) {
    case "title":
      values.title = "";
      break;
    case "organization":
      values.organization = "";
      break;
    case "category":
      values.category = "INTERNSHIP";
      break;
    case "deadline":
      values.deadline = "";
      break;
    case "location":
      values.location = "";
      break;
    case "isRemote":
      values.isRemote = false;
      break;
    case "stipendOrPrize":
      values.stipendOrPrize = "";
      break;
    case "eligibility":
      values.eligibility = "";
      break;
    case "requiredDocuments":
      values.requiredDocuments = "";
      break;
    default:
      break;
  }
}

function isEmptyValue(values: ImportReviewValues, key: string): boolean {
  if (key === "isRemote") return values.isRemote === false;
  if (key === "category") return false;
  if (key === "deadlineTimezone") return false;
  return (values as unknown as Record<string, string>)[key] === "";
}

export function buildImportReview(input: ImportReviewInput): ImportReviewResult {
  const { fields, evidence, droppedFields, model, sourceUrl, sourceText } = input;
  const dropped = new Set(droppedFields);
  const reviews: FieldReviewMap = {};

  function reviewOf(field: ExtractionField, hasValue: boolean): FieldReviewInfo {
    if (dropped.has(field)) {
      return { status: "needs check", note: DROPPED_NOTE };
    }
    if (!hasValue) {
      return { status: "empty" };
    }
    const item = evidence[field];
    if (!item) {
      return { status: "empty" };
    }
    if (item.confidence === "low") {
      return {
        status: "needs check",
        evidence: item.quote,
        confidence: item.confidence,
        note: LOW_CONFIDENCE_NOTE,
      };
    }
    return { status: "extracted", evidence: item.quote, confidence: item.confidence };
  }

  const deadlineTimezone = fields.deadlineTimezone;
  let deadlineValue = "";
  let deadlineDate: Date | null = null;
  let deadlineUnparseable = false;
  if (fields.deadline) {
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(fields.deadline);
    const local = dateOnly ? `${fields.deadline}T23:59` : fields.deadline;
    const utc = zonedDateTimeLocalToUtc(local, deadlineTimezone);
    if (utc && !Number.isNaN(utc.getTime())) {
      // Guard against engines that roll over impossible dates (for example
      // 2026-02-30) instead of returning NaN. A round-trip through the local
      // wall-clock format must reproduce the input.
      const roundTrip = utcToZonedDateTimeLocal(utc, deadlineTimezone);
      if (roundTrip === local) {
        deadlineValue = local;
        deadlineDate = utc;
      } else {
        deadlineUnparseable = true;
      }
    } else {
      deadlineUnparseable = true;
    }
  }

  const values: ImportReviewValues = {
    sourceUrl,
    sourceText,
    title: fields.title ?? "",
    organization: fields.organization ?? "",
    category: fields.category ?? "INTERNSHIP",
    deadline: deadlineValue,
    deadlineTimezone,
    location: fields.location ?? "",
    isRemote: fields.isRemote ?? false,
    stipendOrPrize: fields.stipendOrPrize ?? "",
    eligibility: fields.eligibility ?? "",
    requiredDocuments: fields.requiredDocuments.join(", "),
  };

  reviews.title = reviewOf("title", fields.title !== null);
  reviews.organization = reviewOf("organization", fields.organization !== null);
  reviews.category = reviewOf("category", fields.category !== null);

  if (dropped.has("deadline")) {
    reviews.deadline = { status: "needs check", note: DROPPED_NOTE };
  } else if (fields.deadline === null) {
    reviews.deadline = { status: "empty" };
  } else if (deadlineUnparseable) {
    reviews.deadline = {
      status: "needs check",
      ...(evidence.deadline
        ? { evidence: evidence.deadline.quote, confidence: evidence.deadline.confidence }
        : {}),
      note: INVALID_NOTE,
    };
  } else {
    const base = reviewOf("deadline", true);
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(fields.deadline);
    reviews.deadline = dateOnly
      ? { ...base, status: "needs check", note: DATE_ONLY_NOTE }
      : base;
  }

  if (dropped.has("deadlineTimezone")) {
    reviews.deadlineTimezone = { status: "needs check", note: DROPPED_NOTE };
  } else if (!evidence.deadlineTimezone) {
    reviews.deadlineTimezone = { status: "empty" };
  } else {
    reviews.deadlineTimezone = reviewOf("deadlineTimezone", true);
  }

  reviews.eligibility = reviewOf("eligibility", fields.eligibility !== null);
  reviews.requiredDocuments = reviewOf("requiredDocuments", fields.requiredDocuments.length > 0);
  reviews.stipendOrPrize = reviewOf("stipendOrPrize", fields.stipendOrPrize !== null);
  reviews.location = reviewOf("location", fields.location !== null);
  reviews.isRemote = reviewOf("isRemote", fields.isRemote !== null);

  // Apply the same Zod rules as the manual form. A value that fails a rule is
  // cleared and marked "needs check" so the user can type it again.
  const parsed = opportunitySchema.safeParse({
    title: values.title,
    organization: values.organization,
    category: fields.category ?? "INTERNSHIP",
    sourceUrl,
    sourceText,
    deadline: deadlineDate,
    deadlineTimezone: values.deadlineTimezone,
    location: values.location,
    isRemote: values.isRemote,
    stipendOrPrize: values.stipendOrPrize,
    eligibility: values.eligibility,
    requiredDocuments: fields.requiredDocuments,
    status: "DISCOVERED",
    notes: "",
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (!(key in values)) continue;
      if (isEmptyValue(values, key)) continue;
      clearValue(values, key);
      const formKey = key as ImportFieldKey;
      const existing = reviews[formKey];
      reviews[formKey] = {
        status: "needs check",
        ...(existing?.evidence
          ? { evidence: existing.evidence, confidence: existing.confidence }
          : {}),
        note: INVALID_NOTE,
      };
    }
  }

  return { modelName: model, fields: reviews, values };
}
