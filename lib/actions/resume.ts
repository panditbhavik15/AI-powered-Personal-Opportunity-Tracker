"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { requireUserId } from "@/lib/auth";
import { isAiExtractionEnabled, isAiKeyConfigured } from "@/lib/ai/import-review";
import { extractResumeProfile } from "@/lib/ai/extract-resume";
import { extractResumeText } from "@/lib/resume/extract";
import {
  MAX_RESUME_BYTES,
  RESUME_UPLOAD_RATE_LIMIT,
  RESUME_UPLOAD_RATE_WINDOW_MS,
  validateResumeFile,
} from "@/lib/resume/file";
import { resumeProfileToFormSeed } from "@/lib/resume/profile-mapping";
import { checkRateLimit } from "@/lib/rate-limit";
import type { ProfileFormValues } from "@/lib/actions/profile";

export interface ResumeExtractionSummary {
  modelName: string;
  pageCount: number;
  truncated: boolean;
  counts: {
    skills: number;
    education: number;
    experience: number;
    projects: number;
    certifications: number;
  };
}

export interface ResumeUploadState {
  error?: string;
  values?: ProfileFormValues;
  fileName?: string;
  summary?: ResumeExtractionSummary;
  attempt?: number;
}

export async function uploadResumeAction(
  prevState: ResumeUploadState,
  formData: FormData,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ResumeUploadState> {
  const attempt = (prevState.attempt ?? 0) + 1;

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", attempt };
  }

  const upload = formData.get("resume");
  if (!upload || typeof upload === "string" || typeof upload.arrayBuffer !== "function") {
    return { error: "Choose a PDF resume to upload.", attempt };
  }
  const file = upload as File;
  if (file.size > MAX_RESUME_BYTES) {
    return { error: "The resume must be 5 MB or smaller.", attempt };
  }

  // Check the rate limit before reading the file into memory.
  const limit = checkRateLimit(
    `resume-upload:${userId}`,
    RESUME_UPLOAD_RATE_LIMIT,
    RESUME_UPLOAD_RATE_WINDOW_MS,
  );
  if (!limit.allowed) {
    return {
      error: `Too many resume uploads. Try again in ${limit.retryAfterSeconds} seconds.`,
      attempt,
    };
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return { error: "Could not read the uploaded file. Try again.", attempt };
  }

  const validation = validateResumeFile({
    name: file.name,
    type: file.type,
    size: file.size,
    bytes,
  });
  if (!validation.ok) {
    return { error: validation.message, attempt };
  }

  if (!isAiExtractionEnabled(env) || !isAiKeyConfigured(env)) {
    return {
      error:
        "AI resume parsing is not enabled on this server. Edit your profile manually, or set AI_EXTRACTION_ENABLED=true with a model key.",
      attempt,
    };
  }

  const extractedText = await extractResumeText(bytes);
  if (!extractedText.ok) {
    return { error: extractedText.message, attempt };
  }

  const parsed = await extractResumeProfile(extractedText.text, { env });
  if (!parsed.ok) {
    return {
      error: `Could not build your profile from the resume: ${parsed.message} You can still edit your profile manually.`,
      attempt,
    };
  }

  const seed = resumeProfileToFormSeed(parsed.data);
  const values: ProfileFormValues = {
    ...seed,
    remotePreference: "ANY",
  };

  return {
    values,
    fileName: validation.fileName,
    summary: {
      modelName: parsed.model,
      pageCount: extractedText.pageCount,
      truncated: extractedText.truncated,
      counts: {
        skills: parsed.data.skills.length,
        education: parsed.data.education.length,
        experience: parsed.data.experience.length,
        projects: parsed.data.projects.length,
        certifications: parsed.data.certifications.length,
      },
    },
    attempt,
  };
}
