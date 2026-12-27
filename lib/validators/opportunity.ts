// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { Category, OpportunityStatus } from "@/lib/generated/prisma/enums";
import { z } from "zod";
import { isValidTimeZone, zonedDateTimeLocalToUtc } from "@/lib/deadline";

export const CATEGORY_VALUES = [
  "INTERNSHIP",
  "JOB",
  "HACKATHON",
  "COMPETITION",
  "SCHOLARSHIP",
  "RESEARCH",
  "FELLOWSHIP",
  "CAREER_PROGRAM",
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
  SCHOLARSHIP: "Scholarship",
  RESEARCH: "Research",
  FELLOWSHIP: "Fellowship",
  CAREER_PROGRAM: "Career program",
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

export function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const opportunityIdSchema = z.string().trim().min(1, "Opportunity ID is required");

const optionalTextSchema = z
  .string()
  .trim()
  .nullish()
  .transform((val) => (val ? val : null));

const optionalUrlSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .url("Must be a valid URL (including https://)")
      .refine(isSafeHttpUrl, "URL must use http:// or https://"),
  ])
  .nullish()
  .transform((val) => (val ? val.trim() : null));

const optionalDeadlineSchema = z
  .union([z.date(), z.string().trim(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === undefined || val === null || val === "") {
      return null;
    }
    return val instanceof Date ? val : new Date(val);
  })
  .pipe(z.date({ error: "Invalid deadline date" }).nullable());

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
  requiredSkills: z.array(z.string().trim().min(1)).max(50).default([]),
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

export function extractOpportunityFormInput(formData: FormData): Record<string, unknown> {
  const field = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };

  const rawTimezone = field("deadlineTimezone").trim() || "Asia/Kolkata";
  const rawDeadline = field("deadline").trim();
  const parsedDeadline = rawDeadline
    ? zonedDateTimeLocalToUtc(rawDeadline, rawTimezone) ?? rawDeadline
    : null;

  const requiredDocuments = field("requiredDocuments")
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const requiredSkills = field("requiredSkills")
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  return {
    title: field("title"),
    organization: field("organization"),
    category: field("category"),
    sourceUrl: field("sourceUrl"),
    sourceText: field("sourceText"),
    deadline: parsedDeadline,
    deadlineTimezone: rawTimezone,
    location: field("location"),
    isRemote: formData.get("isRemote") === "on" || formData.get("isRemote") === "true",
    stipendOrPrize: field("stipendOrPrize"),
    eligibility: field("eligibility"),
    requiredDocuments,
    requiredSkills,
    status: field("status") || "DISCOVERED",
    notes: field("notes"),
  };
}
