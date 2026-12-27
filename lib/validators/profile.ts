// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { RemotePreference } from "@/lib/generated/prisma/enums";
import { z } from "zod";
import { CATEGORY_VALUES, isSafeHttpUrl } from "@/lib/validators/opportunity";
import {
  parseCertificationLines,
  parseEducationLines,
  parseExperienceLines,
  parseProjectLines,
} from "@/lib/resume/sections";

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

const cgpaSchema = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (value === "" || value === null) return null;
  if (typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim())) {
    return Number(value.trim());
  }
  return value;
}, z
  .number({ error: "CGPA must be a number" })
  .min(0, "CGPA cannot be negative")
  .max(10, "CGPA must be 10 or less")
  .nullable()
  .optional());

const optionalText = (max: number, message: string) =>
  z.string().trim().max(max, message).optional();

const optionalLink = z
  .string()
  .trim()
  .max(500, "Link is too long")
  .refine((value) => value === "" || isSafeHttpUrl(value), "Link must use http:// or https://")
  .optional();

const educationEntrySchema = z.object({
  degree: z.string().trim().max(150),
  institution: z.string().trim().max(200),
  startYear: z.string().trim().max(20),
  endYear: z.string().trim().max(20),
  details: z.string().trim().max(1000),
});

const experienceEntrySchema = z.object({
  role: z.string().trim().max(150),
  organization: z.string().trim().max(200),
  dates: z.string().trim().max(100),
  description: z.string().trim().max(1500),
});

const projectEntrySchema = z.object({
  name: z.string().trim().max(150),
  technologies: z.string().trim().max(400),
  description: z.string().trim().max(1500),
});

const certificationEntrySchema = z.object({
  name: z.string().trim().max(200),
  issuer: z.string().trim().max(200),
  year: z.string().trim().max(20),
});

export const educationListSchema = z.array(educationEntrySchema).max(20).optional();
export const experienceListSchema = z.array(experienceEntrySchema).max(30).optional();
export const projectListSchema = z.array(projectEntrySchema).max(30).optional();
export const certificationListSchema = z.array(certificationEntrySchema).max(30).optional();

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
  degree: optionalText(150, "Degree is too long"),
  college: optionalText(200, "College name is too long"),
  cgpa: cgpaSchema,
  careerGoals: optionalText(2000, "Career goals are too long"),
  preferredCategories: z
    .array(z.enum(CATEGORY_VALUES))
    .max(CATEGORY_VALUES.length)
    .optional(),
  resumeUrl: optionalLink,
  portfolioUrl: optionalLink,
  education: educationListSchema,
  experience: experienceListSchema,
  projects: projectListSchema,
  certifications: certificationListSchema,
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

/**
 * Turns the profile form into a plain object. Legacy fields are always
 * returned; newer fields are included only when the form sent them so older
 * callers and tests see the same shape for the basic form.
 */
export function extractProfileFormInput(
  formData: FormData,
): Record<string, unknown> {
  const field = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const input: Record<string, unknown> = {
    skills: splitTagList(field("skills")),
    graduationYear: field("graduationYear"),
    location: field("location"),
    remotePreference: field("remotePreference") || "ANY",
    interests: splitTagList(field("interests")),
  };

  if (formData.has("degree")) input.degree = field("degree");
  if (formData.has("college")) input.college = field("college");
  if (formData.has("cgpa")) input.cgpa = field("cgpa");
  if (formData.has("careerGoals")) input.careerGoals = field("careerGoals");
  if (formData.has("preferredCategories")) {
    input.preferredCategories = formData
      .getAll("preferredCategories")
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter(Boolean);
  }
  if (formData.has("resumeUrl")) input.resumeUrl = field("resumeUrl");
  if (formData.has("portfolioUrl")) input.portfolioUrl = field("portfolioUrl");
  if (formData.has("education")) input.education = parseEducationLines(field("education"));
  if (formData.has("experience")) input.experience = parseExperienceLines(field("experience"));
  if (formData.has("projects")) input.projects = parseProjectLines(field("projects"));
  if (formData.has("certifications")) {
    input.certifications = parseCertificationLines(field("certifications"));
  }
  return input;
}
