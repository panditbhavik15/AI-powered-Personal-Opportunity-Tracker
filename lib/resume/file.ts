// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Secure validation for uploaded resume files. The raw PDF is parsed in
// memory and is never written to disk or served publicly.

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_RESUME_TEXT_CHARS = 50_000;
export const RESUME_UPLOAD_RATE_LIMIT = 5;
export const RESUME_UPLOAD_RATE_WINDOW_MS = 30 * 60 * 1000;

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/x-pdf",
  "application/octet-stream",
  "",
]);

export type ResumeFileFailureReason =
  | "missing-file"
  | "empty"
  | "too-large"
  | "invalid-type"
  | "invalid-extension"
  | "invalid-signature"
  | "invalid-name";

export type ResumeFileValidationResult =
  | { ok: true; fileName: string; byteLength: number }
  | { ok: false; reason: ResumeFileFailureReason; message: string };

export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 120);
  return cleaned;
}

function hasPdfSignature(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PDF_MAGIC.length) return false;
  return PDF_MAGIC.every((byte, index) => bytes[index] === byte);
}

export function validateResumeFile(input: {
  name?: string | null;
  type?: string | null;
  size?: number | null;
  bytes: Uint8Array;
}): ResumeFileValidationResult {
  const bytes = input.bytes;
  if (!bytes || bytes.byteLength === 0) {
    return { ok: false, reason: "empty", message: "The uploaded file is empty." };
  }
  if (bytes.byteLength > MAX_RESUME_BYTES || (input.size ?? 0) > MAX_RESUME_BYTES) {
    return { ok: false, reason: "too-large", message: "The resume must be 5 MB or smaller." };
  }
  const rawName = input.name ?? "";
  if (!rawName.trim()) {
    return { ok: false, reason: "invalid-name", message: "The uploaded file needs a name." };
  }
  if (!rawName.trim().toLowerCase().endsWith(".pdf")) {
    return { ok: false, reason: "invalid-extension", message: "Only PDF resumes are accepted." };
  }
  const fileName = sanitizeFileName(rawName);
  if (!fileName || !fileName.toLowerCase().endsWith(".pdf")) {
    return { ok: false, reason: "invalid-name", message: "The file name is not valid." };
  }
  const mime = (input.type ?? "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return { ok: false, reason: "invalid-type", message: "Only PDF resumes are accepted." };
  }
  if (!hasPdfSignature(bytes)) {
    return {
      ok: false,
      reason: "invalid-signature",
      message: "The file does not look like a valid PDF. Export your resume as a PDF and try again.",
    };
  }
  return { ok: true, fileName, byteLength: bytes.byteLength };
}
