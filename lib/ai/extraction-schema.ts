// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Zod schema for the answer the LLM must return.
// Every field carries a value, a short quote from the page (evidence), and a
// confidence level. Fields without evidence are dropped later.

import { z } from "zod";
import { CATEGORY_VALUES } from "@/lib/validators/opportunity";

export const CONFIDENCE_VALUES = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCE_VALUES)[number];

function fieldSchema<T extends z.ZodType>(value: T) {
  return z
    .object({
      value: value.nullable(),
      evidence: z.string().trim().max(500).nullable(),
      confidence: z.enum(CONFIDENCE_VALUES),
    })
    .strict();
}

export const extractionAnswerSchema = z
  .object({
    title: fieldSchema(z.string().trim().max(300)),
    organization: fieldSchema(z.string().trim().max(300)),
    category: fieldSchema(z.enum(CATEGORY_VALUES)),
    deadline: fieldSchema(z.string().trim().max(100)),
    deadlineTimezone: fieldSchema(z.string().trim().max(100)),
    eligibility: fieldSchema(z.string().trim().max(4000)),
    requiredDocuments: fieldSchema(z.array(z.string().trim().max(200)).max(30)),
    stipendOrPrize: fieldSchema(z.string().trim().max(1000)),
    location: fieldSchema(z.string().trim().max(300)),
    isRemote: fieldSchema(z.boolean()),
  })
  .strict();

export type ExtractionAnswer = z.infer<typeof extractionAnswerSchema>;

export type ExtractionFieldName = keyof ExtractionAnswer;

export const EXTRACTION_FIELD_NAMES: ExtractionFieldName[] = [
  "title",
  "organization",
  "category",
  "deadline",
  "deadlineTimezone",
  "eligibility",
  "requiredDocuments",
  "stipendOrPrize",
  "location",
  "isRemote",
];
