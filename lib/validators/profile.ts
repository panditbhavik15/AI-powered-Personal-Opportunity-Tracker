// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { RemotePreference } from "@/lib/generated/prisma/enums";
import { z } from "zod";

export const REMOTE_PREFERENCE_VALUES = [
  "ANY",
  "REMOTE",
  "ONSITE",
] as const satisfies readonly RemotePreference[];

export type RemotePreferenceValue = (typeof REMOTE_PREFERENCE_VALUES)[number];

export const REMOTE_PREFERENCE_LABELS: Record<RemotePreferenceValue, string> = {
  ANY: "No preference",
  REMOTE: "Remote only",
  ONSITE: "On-site only",
};

const tagListSchema = z
  .array(z.string().trim().min(1))
  .max(50, "Add up to 50 items")
  .default([]);

const graduationYearSchema = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string" && /^\d{4}$/.test(value.trim())) {
    return Number(value.trim());
  }
  return value;
}, z
  .number({ error: "Graduation year must be a 4-digit year" })
  .int("Graduation year must be a whole number")
  .min(1950, "Graduation year is too early")
  .max(2100, "Graduation year is too late")
  .nullable());

export const profileSchema = z.object({
  skills: tagListSchema,
  graduationYear: graduationYearSchema,
  location: z
    .string()
    .trim()
    .max(120, "Location is too long")
    .nullish()
    .transform((val) => (val ? val : null)),
  remotePreference: z.enum(REMOTE_PREFERENCE_VALUES).default("ANY"),
  interests: tagListSchema,
});

export type ProfileInput = z.infer<typeof profileSchema>;

export function splitTagList(raw: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const part of raw.split(/[\n,]+/)) {
    const value = part.trim();
    if (!value) {
      continue;
    }
    const key = value.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    items.push(value);
  }
  return items;
}

export function extractProfileFormInput(
  formData: FormData,
): Record<string, unknown> {
  const field = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    skills: splitTagList(field("skills")),
    graduationYear: field("graduationYear"),
    location: field("location"),
    remotePreference: field("remotePreference") || "ANY",
    interests: splitTagList(field("interests")),
  };
}
