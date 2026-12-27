// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Pure parsing helpers for batch import. The server action stays thin and
// processes these entries one at a time.

import { isSafeHttpUrl } from "@/lib/validators/opportunity";

export const MAX_BATCH_IMPORT_URLS = 5;
export const BATCH_AI_OFF_NOTE =
  "AI extraction is off. Open each link below to fill the form manually.";

export interface BatchUrlEntry {
  url: string;
  valid: boolean;
  error?: string;
  /** Index of the first identical link in the batch, when this is a repeat. */
  duplicateOf?: number;
}

export type BatchUrlParseResult =
  | { ok: true; entries: BatchUrlEntry[] }
  | { ok: false; error: string };

export function parseBatchUrls(raw: string): BatchUrlParseResult {
  const tokens = (raw ?? "")
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return { ok: false, error: "Add at least one link." };
  }
  if (tokens.length > MAX_BATCH_IMPORT_URLS) {
    return {
      ok: false,
      error: `Add up to ${MAX_BATCH_IMPORT_URLS} links at a time.`,
    };
  }

  const seen = new Map<string, number>();
  const entries: BatchUrlEntry[] = tokens.map((url, index) => {
    if (!isSafeHttpUrl(url)) {
      return { url, valid: false, error: "URL must use http:// or https://" };
    }
    const firstIndex = seen.get(url);
    if (firstIndex !== undefined) {
      return { url, valid: true, duplicateOf: firstIndex };
    }
    seen.set(url, index);
    return { url, valid: true };
  });

  return { ok: true, entries };
}
