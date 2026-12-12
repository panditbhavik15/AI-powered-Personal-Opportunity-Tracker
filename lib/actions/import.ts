"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { z } from "zod";
import { isSafeHttpUrl } from "@/lib/validators/opportunity";

const MAX_SOURCE_TEXT = 20000;

export interface ImportDraftValues {
  sourceUrl: string;
  sourceText: string;
}

export interface ImportDraftState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: ImportDraftValues;
  attempt?: number;
}

const importDraftSchema = z
  .object({
    sourceUrl: z.string().trim(),
    sourceText: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    if (data.sourceUrl && !isSafeHttpUrl(data.sourceUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sourceUrl"],
        message: "URL must use http:// or https://",
      });
    }
    if (!data.sourceUrl && !data.sourceText) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sourceText"],
        message: "Provide at least a URL or raw text.",
      });
    }
    if (data.sourceText.length > MAX_SOURCE_TEXT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sourceText"],
        message: `Pasted text is too long (max ${MAX_SOURCE_TEXT} characters).`,
      });
    }
  });

export async function startImportAction(
  prevState: ImportDraftState,
  formData: FormData,
): Promise<ImportDraftState> {
  const sourceUrl = String(formData.get("sourceUrl") ?? "").trim();
  const sourceText = String(formData.get("sourceText") ?? "").trim();
  const attempt = (prevState.attempt ?? 0) + 1;

  const parsed = importDraftSchema.safeParse({ sourceUrl, sourceText });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error).fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [key, messages] of Object.entries(flattened)) {
      if (messages?.[0]) {
        fieldErrors[key] = messages[0];
      }
    }
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors,
      values: { sourceUrl, sourceText },
      attempt,
    };
  }

  return { values: parsed.data, attempt };
}
