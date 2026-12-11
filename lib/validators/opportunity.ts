import type { Category, OpportunityStatus } from "@prisma/client";
import { z } from "zod";
import { isValidTimeZone, zonedDateTimeLocalToUtc } from "@/lib/deadline";

export const CATEGORY_VALUES = [
  "INTERNSHIP",
  "JOB",
  "HACKATHON",
  "COMPETITION",
] as const satisfies readonly Category[];

export const STATUS_VALUES = [
  "DISCOVERED",
  "SAVING",
  "APPLIED",
  "INTERVIEWING",
  "OFFER",
  "REJECTED",
  "CLOSED",
] as const satisfies readonly OpportunityStatus[];

export type CategoryValue = (typeof CATEGORY_VALUES)[number];
export type OpportunityStatusValue = (typeof STATUS_VALUES)[number];

export const CATEGORY_LABELS: Record<CategoryValue, string> = {
  INTERNSHIP: "Internship",
  JOB: "Job",
  HACKATHON: "Hackathon",
  COMPETITION: "Competition",
};

export const STATUS_LABELS: Record<OpportunityStatusValue, string> = {
  DISCOVERED: "Discovered",
  SAVING: "Saving",
  APPLIED: "Applied",
  INTERVIEWING: "Interviewing",
  OFFER: "Offer",
  REJECTED: "Rejected",
  CLOSED: "Closed",
};

const optionalTextSchema = z.preprocess((val) => {
  if (val === undefined || val === null) {
    return null;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed === "" ? null : trimmed;
  }
  return val;
}, z.string().nullable());

const optionalUrlSchema = z.preprocess(
  (val) => {
    if (val === undefined || val === null) {
      return null;
    }
    if (typeof val === "string") {
      const trimmed = val.trim();
      return trimmed === "" ? null : trimmed;
    }
    return val;
  },
  z
    .string()
    .url("Must be a valid URL (including https://)")
    .nullable(),
);

const optionalDeadlineSchema = z.preprocess((val) => {
  if (val === undefined || val === null || val === "") {
    return null;
  }
  if (val instanceof Date) {
    return val;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) {
      return null;
    }
    return new Date(trimmed);
  }
  return val;
}, z.date({ error: "Invalid deadline date" }).nullable());

const timezoneSchema = z
  .string()
  .trim()
  .min(1, "Timezone is required")
  .refine(isValidTimeZone, "Must be a valid IANA timezone (e.g. Asia/Kolkata)")
  .default("Asia/Kolkata");

export const opportunitySchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  organization: z.string().trim().min(1, "Organization is required"),
  category: z.enum(CATEGORY_VALUES),
  sourceUrl: optionalUrlSchema.default(null),
  sourceText: optionalTextSchema.default(null),
  deadline: optionalDeadlineSchema.default(null),
  deadlineTimezone: timezoneSchema,
  location: optionalTextSchema.default(null),
  isRemote: z.boolean().default(false),
  stipendOrPrize: optionalTextSchema.default(null),
  eligibility: optionalTextSchema.default(null),
  requiredDocuments: z.array(z.string().trim().min(1)).default([]),
  status: z.enum(STATUS_VALUES).default("DISCOVERED"),
  notes: optionalTextSchema.default(null),
});

export type OpportunityInput = z.infer<typeof opportunitySchema>;

export const opportunityStatusSchema = z.object({
  status: z.enum(STATUS_VALUES),
});

export const opportunityFilterSchema = z.object({
  category: z.enum(CATEGORY_VALUES).optional(),
  status: z.enum(STATUS_VALUES).optional(),
});

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function extractOpportunityFormInput(formData: FormData): Record<string, unknown> {
  const rawTimezone = getStringField(formData, "deadlineTimezone").trim() || "Asia/Kolkata";
  const rawDeadline = getStringField(formData, "deadline").trim();
  const parsedDeadline = rawDeadline
    ? zonedDateTimeLocalToUtc(rawDeadline, rawTimezone) ?? rawDeadline
    : null;

  const rawDocs = getStringField(formData, "requiredDocuments");
  const requiredDocuments = rawDocs
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return {
    title: getStringField(formData, "title"),
    organization: getStringField(formData, "organization"),
    category: getStringField(formData, "category"),
    sourceUrl: getStringField(formData, "sourceUrl"),
    sourceText: getStringField(formData, "sourceText"),
    deadline: parsedDeadline,
    deadlineTimezone: rawTimezone,
    location: getStringField(formData, "location"),
    isRemote: formData.get("isRemote") === "on" || formData.get("isRemote") === "true",
    stipendOrPrize: getStringField(formData, "stipendOrPrize"),
    eligibility: getStringField(formData, "eligibility"),
    requiredDocuments,
    status: getStringField(formData, "status") || "DISCOVERED",
    notes: getStringField(formData, "notes"),
  };
}
