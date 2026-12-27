"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { sanitizeFileName } from "@/lib/resume/file";
import {
  extractProfileFormInput,
  profileSchema,
  type ProfileInput,
} from "@/lib/validators/profile";

export interface ProfileFormValues {
  skills: string;
  graduationYear: string;
  location: string;
  remotePreference: string;
  interests: string;
  degree: string;
  college: string;
  cgpa: string;
  careerGoals: string;
  preferredCategories: string[];
  resumeUrl: string;
  portfolioUrl: string;
  education: string;
  experience: string;
  projects: string;
  certifications: string;
}

export interface ProfileFormState {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  values?: ProfileFormValues;
  attempt?: number;
}

function str(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function snapshotProfileValues(formData: FormData): ProfileFormValues {
  return {
    skills: str(formData, "skills"),
    graduationYear: str(formData, "graduationYear"),
    location: str(formData, "location"),
    remotePreference: str(formData, "remotePreference") || "ANY",
    interests: str(formData, "interests"),
    degree: str(formData, "degree"),
    college: str(formData, "college"),
    cgpa: str(formData, "cgpa"),
    careerGoals: str(formData, "careerGoals"),
    preferredCategories: formData
      .getAll("preferredCategories")
      .filter((value): value is string => typeof value === "string"),
    resumeUrl: str(formData, "resumeUrl"),
    portfolioUrl: str(formData, "portfolioUrl"),
    education: str(formData, "education"),
    experience: str(formData, "experience"),
    projects: str(formData, "projects"),
    certifications: str(formData, "certifications"),
  };
}

function firstFieldErrors(error: z.ZodError<ProfileInput>): Record<string, string> {
  const flattened = z.flattenError(error).fieldErrors;
  const result: Record<string, string> = {};
  for (const [key, messages] of Object.entries(flattened)) {
    if (messages?.[0]) {
      result[key] = messages[0];
    }
  }
  return result;
}

function nullableText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

async function saveProfile(
  prevState: ProfileFormState,
  formData: FormData,
  options: { resumeFileName?: string | null; successMessage?: string } = {},
): Promise<ProfileFormState> {
  const values = snapshotProfileValues(formData);
  const attempt = (prevState.attempt ?? 0) + 1;

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", values, attempt };
  }

  const parsed = profileSchema.safeParse(extractProfileFormInput(formData));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: firstFieldErrors(parsed.error),
      values,
      attempt,
    };
  }

  if (!process.env.DATABASE_URL) {
    return {
      error: "Database is not configured. Add DATABASE_URL to .env and run migrations.",
      values,
      attempt,
    };
  }

  const data = {
    skills: parsed.data.skills,
    graduationYear: parsed.data.graduationYear,
    location: parsed.data.location,
    remotePreference: parsed.data.remotePreference,
    interests: parsed.data.interests,
    degree: nullableText(parsed.data.degree),
    college: nullableText(parsed.data.college),
    cgpa: parsed.data.cgpa ?? null,
    careerGoals: nullableText(parsed.data.careerGoals),
    preferredCategories: parsed.data.preferredCategories ?? [],
    resumeUrl: nullableText(parsed.data.resumeUrl),
    portfolioUrl: nullableText(parsed.data.portfolioUrl),
    education: parsed.data.education ?? [],
    experience: parsed.data.experience ?? [],
    projects: parsed.data.projects ?? [],
    certifications: parsed.data.certifications ?? [],
  };

  const resumeFileName = options.resumeFileName
    ? sanitizeFileName(options.resumeFileName)
    : null;
  const resumeMeta = resumeFileName
    ? { resumeFileName, resumeParsedAt: new Date() }
    : {};

  try {
    await db.userProfile.upsert({
      where: { userId },
      create: { ...data, ...resumeMeta, userId },
      update: { ...data, ...resumeMeta },
    });
  } catch (error) {
    console.error("saveProfileAction database write failed:", error);
    return { error: "Failed to save profile. Check your database connection.", values, attempt };
  }

  revalidatePath("/profile");
  revalidatePath("/opportunities");
  revalidatePath("/");
  revalidatePath("/applications");
  revalidatePath("/recommendations");
  return {
    success:
      options.successMessage ??
      "Profile saved. Eligibility checks, skill gaps, and match scores now use these values.",
    values,
    attempt,
  };
}

export async function saveProfileAction(
  prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  return saveProfile(prevState, formData);
}

export async function saveResumeProfileAction(
  prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const rawFileName = formData.get("resumeFileName");
  const resumeFileName = typeof rawFileName === "string" && rawFileName.trim()
    ? rawFileName
    : null;
  return saveProfile(prevState, formData, {
    resumeFileName,
    successMessage:
      "Profile saved with your resume details. Edit any field here or on the Profile page at any time.",
  });
}
