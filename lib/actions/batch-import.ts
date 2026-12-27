"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import {
  AI_IMPORT_RATE_LIMIT,
  AI_IMPORT_RATE_WINDOW_MS,
  AI_KEY_MISSING_NOTE,
  buildImportReview,
  isAiExtractionEnabled,
  isAiKeyConfigured,
  type FieldReviewMap,
  type ImportReviewValues,
} from "@/lib/ai/import-review";
import { BATCH_AI_OFF_NOTE, parseBatchUrls } from "@/lib/ai/batch-import";
import { checkRateLimit } from "@/lib/rate-limit";

export interface BatchImportItem {
  url: string;
  status: "ready" | "manual" | "duplicate" | "invalid";
  /** Full pre-filled values for ready items, or the source URL for manual ones. */
  values?: Partial<ImportReviewValues> & { sourceUrl: string; sourceText: string };
  review?: { modelName: string; fields: FieldReviewMap };
  fallbackReason?: string;
  duplicateId?: string;
  duplicateOf?: number;
  error?: string;
}

export interface BatchImportState {
  error?: string;
  notice?: string;
  items?: BatchImportItem[];
  attempt?: number;
}

function manualItem(
  url: string,
  fallbackReason: string,
): BatchImportItem {
  return {
    url,
    status: "manual",
    values: { sourceUrl: url, sourceText: "" },
    fallbackReason,
  };
}

export async function batchImportAction(
  prevState: BatchImportState,
  formData: FormData,
  env: NodeJS.ProcessEnv = process.env,
): Promise<BatchImportState> {
  const attempt = (prevState.attempt ?? 0) + 1;
  const parsed = parseBatchUrls(String(formData.get("urls") ?? ""));
  if (!parsed.ok) {
    return { error: parsed.error, attempt };
  }

  let userId: string;
  try {
    const { requireUserId } = await import("@/lib/auth");
    userId = await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", attempt };
  }

  const aiEnabled = isAiExtractionEnabled(env);
  const keyConfigured = isAiKeyConfigured(env);

  if (!aiEnabled || !keyConfigured) {
    const items: BatchImportItem[] = parsed.entries.map((entry) => {
      if (!entry.valid) {
        return {
          url: entry.url,
          status: "invalid",
          error: entry.error ?? "Invalid URL.",
        };
      }
      if (entry.duplicateOf !== undefined) {
        return {
          url: entry.url,
          status: "duplicate",
          duplicateOf: entry.duplicateOf,
          error: "This link appears more than once in this batch.",
        };
      }
      return manualItem(entry.url, "");
    });
    return {
      items,
      attempt,
      notice: aiEnabled ? AI_KEY_MISSING_NOTE : BATCH_AI_OFF_NOTE,
    };
  }

  const { db } = await import("@/lib/db");
  const { fetchPage } = await import("@/lib/ai/fetch-page");
  const { extractOpportunity } = await import("@/lib/ai/extract-opportunity");

  const items: BatchImportItem[] = [];

  // Process strictly one by one in the order the user entered them.
  for (const entry of parsed.entries) {
    if (!entry.valid) {
      items.push({
        url: entry.url,
        status: "invalid",
        error: entry.error ?? "Invalid URL.",
      });
      continue;
    }
    if (entry.duplicateOf !== undefined) {
      items.push({
        url: entry.url,
        status: "duplicate",
        duplicateOf: entry.duplicateOf,
        error: "This link appears more than once in this batch.",
      });
      continue;
    }

    try {
      const existing = await db.opportunity.findFirst({
        where: { sourceUrl: entry.url, userId },
        select: { id: true },
      });
      if (existing) {
        items.push({
          url: entry.url,
          status: "duplicate",
          duplicateId: existing.id,
          error: "This link is already in your tracker.",
        });
        continue;
      }

      const limit = checkRateLimit(
        `ai-import:${userId}`,
        AI_IMPORT_RATE_LIMIT,
        AI_IMPORT_RATE_WINDOW_MS,
      );
      if (!limit.allowed) {
        items.push(
          manualItem(
            entry.url,
            `Too many AI imports. Try again in ${limit.retryAfterSeconds} seconds.`,
          ),
        );
        continue;
      }

      const fetched = await fetchPage(entry.url);
      if (!fetched.ok) {
        items.push(manualItem(entry.url, fetched.message));
        continue;
      }
      if (!fetched.text) {
        items.push(
          manualItem(entry.url, "There is no page text to extract from."),
        );
        continue;
      }

      const extracted = await extractOpportunity(fetched.text, { env });
      if (!extracted.ok) {
        items.push(manualItem(entry.url, extracted.message));
        continue;
      }

      const review = buildImportReview({
        fields: extracted.fields,
        evidence: extracted.evidence,
        droppedFields: extracted.droppedFields,
        model: extracted.model,
        sourceUrl: entry.url,
        sourceText: "",
      });

      items.push({
        url: entry.url,
        status: "ready",
        values: review.values,
        review: { modelName: review.modelName, fields: review.fields },
      });
    } catch {
      items.push(
        manualItem(entry.url, "AI extraction is not available right now."),
      );
    }
  }

  return { items, attempt };
}
