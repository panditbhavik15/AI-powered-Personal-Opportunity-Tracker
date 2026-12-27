// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Server-only PDF text extraction. Uses unpdf (bundled PDF.js) and returns a
// typed result so the upload action can show a clear error instead of crashing.

import { MAX_RESUME_TEXT_CHARS } from "@/lib/resume/file";

export type ResumeTextFailureReason =
  | "extraction-failed"
  | "encrypted"
  | "empty-text";

export type ResumeTextResult =
  | { ok: true; text: string; pageCount: number; truncated: boolean }
  | { ok: false; reason: ResumeTextFailureReason; message: string };

export interface PdfTextExtractor {
  (bytes: Uint8Array): Promise<{ totalPages: number; text: string | string[] }>;
}

// unpdf 3.x bundles PDF.js code that reads `Iterator.prototype`. The global
// `Iterator` exists in Node 22 and newer, but the project supports Node 20.
// Provide the minimal shape PDF.js reads so extraction also works on Node 20.
function ensureIteratorGlobal(): void {
  const scope = globalThis as typeof globalThis & { Iterator?: unknown };
  if (typeof scope.Iterator !== "undefined") return;
  Object.defineProperty(scope, "Iterator", {
    value: { prototype: Object.getPrototypeOf([][Symbol.iterator]()) },
    configurable: true,
    writable: true,
  });
}

async function defaultExtractor(
  bytes: Uint8Array,
): Promise<{ totalPages: number; text: string | string[] }> {
  ensureIteratorGlobal();
  const { extractText } = await import("unpdf");
  // Copy the buffer so the PDF worker never receives a detached view.
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const result = await extractText(copy, { mergePages: true });
  return { totalPages: result.totalPages, text: result.text };
}

function normalizeText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractResumeText(
  bytes: Uint8Array,
  options: { extractor?: PdfTextExtractor; maxChars?: number } = {},
): Promise<ResumeTextResult> {
  if (!bytes || bytes.byteLength === 0) {
    return { ok: false, reason: "empty-text", message: "The uploaded file is empty." };
  }
  const extractor = options.extractor ?? defaultExtractor;
  let extracted: { totalPages: number; text: string | string[] };
  try {
    extracted = await extractor(bytes);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/password|encrypt/i.test(message)) {
      return {
        ok: false,
        reason: "encrypted",
        message: "This PDF is password-protected. Remove the password and upload it again.",
      };
    }
    return {
      ok: false,
      reason: "extraction-failed",
      message: "Could not read text from this PDF. Try exporting it again as a text-based PDF.",
    };
  }

  const rawText = Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text;
  const text = normalizeText(rawText ?? "");
  if (!text) {
    return {
      ok: false,
      reason: "empty-text",
      message: "No selectable text was found in this PDF. Scanned or image-only resumes are not supported.",
    };
  }
  const maxChars = options.maxChars ?? MAX_RESUME_TEXT_CHARS;
  if (text.length > maxChars) {
    return {
      ok: true,
      text: text.slice(0, maxChars).trimEnd(),
      pageCount: extracted.totalPages,
      truncated: true,
    };
  }
  return { ok: true, text, pageCount: extracted.totalPages, truncated: false };
}
