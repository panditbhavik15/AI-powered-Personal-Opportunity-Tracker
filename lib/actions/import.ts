"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { z } from "zod";
import {
  AI_IMPORT_RATE_LIMIT,
  AI_IMPORT_RATE_WINDOW_MS,
  AI_KEY_MISSING_NOTE,
  buildImportReview,
  isAiExtractionEnabled,
  isAiKeyConfigured,
  type FieldReviewMap,
} from "@/lib/ai/import-review";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSafeHttpUrl } from "@/lib/validators/opportunity";
import type { OpportunityFormValues } from "@/lib/actions/opportunity";

const MAX_SOURCE_TEXT = 20000;

export interface ImportDraftValues {
  sourceUrl: string;
  sourceText: string;
}

export interface ImportReviewSummary {
  modelName: string;
  fields: FieldReviewMap;
}

export interface ImportDraftState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: ImportDraftValues & Partial<OpportunityFormValues>;
  attempt?: number;
  /** Set when the source URL is already tracked by this user. */
  duplicateId?: string;
  duplicateUrl?: string;
  /** Short reason shown when AI extraction could not finish. */
  fallbackReason?: string;
  /** Quiet notice shown when AI extraction is skipped, for example no API key. */
  notice?: string;
  /** Per-field status and evidence quotes from the model. */
  review?: ImportReviewSummary;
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

function fallbackState(
  values: ImportDraftValues,
  attempt: number,
  reason: string,
): ImportDraftState {
  return {
    values: { sourceUrl: values.sourceUrl, sourceText: values.sourceText },
    fallbackReason: reason,
    attempt,
  };
}

export async function startImportAction(
  prevState: ImportDraftState,
  formData: FormData,
  env: NodeJS.ProcessEnv = process.env,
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

  const draft = parsed.data;

  // Feature flag off: keep the current manual handoff exactly as it was.
  if (!isAiExtractionEnabled(env)) {
    return { values: draft, attempt };
  }

  // No model key on the server: skip fetch and extraction, go to the manual form.
  if (!isAiKeyConfigured(env)) {
    return { values: draft, notice: AI_KEY_MISSING_NOTE, attempt };
  }

  try {
    const { requireUserId } = await import("@/lib/auth");
    let userId: string;
    try {
      userId = await requireUserId();
    } catch {
      return {
        error: "Please sign in to continue.",
        values: { sourceUrl: draft.sourceUrl, sourceText: draft.sourceText },
        attempt,
      };
    }

    if (draft.sourceUrl) {
      const { db } = await import("@/lib/db");
      const existing = await db.opportunity.findFirst({
        where: { sourceUrl: draft.sourceUrl, userId },
        select: { id: true },
      });
      if (existing) {
        return {
          duplicateId: existing.id,
          duplicateUrl: draft.sourceUrl,
          attempt,
        };
      }
    }

    const limit = checkRateLimit(
      `ai-import:${userId}`,
      AI_IMPORT_RATE_LIMIT,
      AI_IMPORT_RATE_WINDOW_MS,
    );
    if (!limit.allowed) {
      return fallbackState(
        draft,
        attempt,
        `Too many AI imports. Try again in ${limit.retryAfterSeconds} seconds.`,
      );
    }

    let pageText = draft.sourceText;
    if (draft.sourceUrl) {
      const { fetchPage } = await import("@/lib/ai/fetch-page");
      const fetched = await fetchPage(draft.sourceUrl);
      if (fetched.ok) {
        const { extractText } = await import("@/lib/ai/extract-text");
        pageText = extractText(fetched.text, fetched.contentType).text;
      } else if (!draft.sourceText) {
        return fallbackState(draft, attempt, fetched.message);
      }
    }

    if (!pageText) {
      return fallbackState(draft, attempt, "There is no page text to extract from.");
    }

    const { extractOpportunity } = await import("@/lib/ai/extract-opportunity");
    const extracted = await extractOpportunity(pageText, { env });
    if (!extracted.ok) {
      return fallbackState(draft, attempt, extracted.message);
    }

    const review = buildImportReview({
      fields: extracted.fields,
      evidence: extracted.evidence,
      droppedFields: extracted.droppedFields,
      model: extracted.model,
      sourceUrl: draft.sourceUrl,
      sourceText: draft.sourceText,
    });

    return {
      values: review.values,
      review: { modelName: review.modelName, fields: review.fields },
      attempt,
    };
  } catch {
    return fallbackState(draft, attempt, "AI extraction is not available right now.");
  }
}
