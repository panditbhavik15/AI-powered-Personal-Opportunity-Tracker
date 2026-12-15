"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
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
}

export interface ProfileFormState {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  values?: ProfileFormValues;
  attempt?: number;
}

function snapshotProfileValues(formData: FormData): ProfileFormValues {
  const str = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    skills: str("skills"),
    graduationYear: str("graduationYear"),
    location: str("location"),
    remotePreference: str("remotePreference") || "ANY",
    interests: str("interests"),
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

export async function saveProfileAction(
  prevState: ProfileFormState,
  formData: FormData,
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
  };

  try {
    await db.userProfile.upsert({
      where: { userId },
      create: { ...data, userId },
      update: data,
    });
  } catch {
    return { error: "Failed to save profile. Check your database connection.", values, attempt };
  }

  revalidatePath("/profile");
  revalidatePath("/opportunities");
  return {
    success: "Profile saved. Fit scores now use these values.",
    values,
    attempt,
  };
}
