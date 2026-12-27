// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Zod schema for the structured resume answer returned by the model.
// The prompt asks for these exact keys; missing or extra keys fail the schema
// and trigger one retry, then a typed error.

import { z } from "zod";

const nullableText = (max: number) => z.string().trim().max(max).nullable();

const technologiesSchema = z.preprocess(
  (value) => {
    if (Array.isArray(value)) {
      return value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .join(", ");
    }
    return value;
  },
  z.string().trim().max(500),
);

export const resumeProfileSchema = z
  .object({
    summary: nullableText(3000),
    degree: nullableText(150),
    college: nullableText(200),
    graduationYear: z.number().int().min(1950).max(2100).nullable(),
    cgpa: z.number().min(0).max(10).nullable(),
    skills: z.array(z.string().trim().min(1).max(100)).max(60),
    interests: z.array(z.string().trim().min(1).max(100)).max(30),
    careerGoals: nullableText(1000),
    preferredLocation: nullableText(150),
    education: z
      .array(
        z
          .object({
            degree: z.string().trim().max(150),
            institution: z.string().trim().max(200),
            startYear: z.string().trim().max(20),
            endYear: z.string().trim().max(20),
            details: z.string().trim().max(1000),
          })
          .strict(),
      )
      .max(20),
    experience: z
      .array(
        z
          .object({
            role: z.string().trim().max(150),
            organization: z.string().trim().max(200),
            dates: z.string().trim().max(100),
            description: z.string().trim().max(1500),
          })
          .strict(),
      )
      .max(30),
    projects: z
      .array(
        z
          .object({
            name: z.string().trim().max(150),
            technologies: technologiesSchema,
            description: z.string().trim().max(1500),
          })
          .strict(),
      )
      .max(30),
    certifications: z
      .array(
        z
          .object({
            name: z.string().trim().max(200),
            issuer: z.string().trim().max(200),
            year: z.string().trim().max(20),
          })
          .strict(),
      )
      .max(30),
    links: z
      .object({
        portfolio: nullableText(500),
        linkedin: nullableText(500),
        github: nullableText(500),
        website: nullableText(500),
      })
      .strict(),
  })
  .strict();

export type ResumeProfileData = z.infer<typeof resumeProfileSchema>;

export const RESUME_PROFILE_KEYS = [
  "summary",
  "degree",
  "college",
  "graduationYear",
  "cgpa",
  "skills",
  "interests",
  "careerGoals",
  "preferredLocation",
  "education",
  "experience",
  "projects",
  "certifications",
  "links",
] as const;
