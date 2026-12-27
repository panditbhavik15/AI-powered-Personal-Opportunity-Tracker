"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { Prisma } from "@/lib/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUserId, readSession } from "@/lib/auth";
import {
  extractOpportunityFormInput,
  opportunityIdSchema,
  opportunitySchema,
  opportunityStatusSchema,
  type OpportunityInput,
} from "@/lib/validators/opportunity";
import { legacyStatusToStage } from "@/lib/applications";

export interface OpportunityFormValues {
  title: string;
  organization: string;
  category: string;
  sourceUrl: string;
  sourceText: string;
  deadline: string;
  deadlineTimezone: string;
  location: string;
  isRemote: boolean;
  stipendOrPrize: string;
  eligibility: string;
  requiredDocuments: string;
  requiredSkills: string;
  status: string;
  notes: string;
}

export interface OpportunityFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: OpportunityFormValues;
  attempt?: number;
}

function snapshotFormValues(formData: FormData): OpportunityFormValues {
  const str = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    title: str("title"),
    organization: str("organization"),
    category: str("category") || "INTERNSHIP",
    sourceUrl: str("sourceUrl"),
    sourceText: str("sourceText"),
    deadline: str("deadline"),
    deadlineTimezone: str("deadlineTimezone") || "Asia/Kolkata",
    location: str("location"),
    isRemote: formData.get("isRemote") === "on" || formData.get("isRemote") === "true",
    stipendOrPrize: str("stipendOrPrize"),
    eligibility: str("eligibility"),
    requiredDocuments: str("requiredDocuments"),
    requiredSkills: str("requiredSkills"),
    status: str("status") || "DISCOVERED",
    notes: str("notes"),
  };
}

function firstFieldErrors(error: z.ZodError<OpportunityInput>): Record<string, string> {
  const flattened = z.flattenError(error).fieldErrors;
  const result: Record<string, string> = {};
  for (const [key, messages] of Object.entries(flattened)) {
    if (messages?.[0]) {
      result[key] = messages[0];
    }
  }
  return result;
}

async function saveOpportunity(
  prevState: OpportunityFormState,
  formData: FormData,
  persist: (data: OpportunityInput) => Promise<void>,
  fallbackError: string,
): Promise<OpportunityFormState> {
  const values = snapshotFormValues(formData);
  const attempt = (prevState.attempt ?? 0) + 1;
  const parsed = opportunitySchema.safeParse(extractOpportunityFormInput(formData));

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

  try {
    await persist(parsed.data);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: "An opportunity with this Source URL already exists.",
        fieldErrors: { sourceUrl: "This URL is already tracked." },
        values,
        attempt,
      };
    }
    return { error: fallbackError, values, attempt };
  }

  return {};
}

export async function createOpportunityAction(
  prevState: OpportunityFormState,
  formData: FormData,
): Promise<OpportunityFormState> {
  try {
    await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", values: snapshotFormValues(formData), attempt: (prevState.attempt ?? 0) + 1 };
  }
  const result = await saveOpportunity(
    prevState,
    formData,
    async (data) => {
      const userId = await requireUserId();
      await db.opportunity.create({ data: { ...data, userId } });
    },
    "Failed to save opportunity. Check your database connection.",
  );

  if (result.error) {
    return result;
  }

  revalidatePath("/opportunities");
  redirect("/opportunities");
}

export async function updateOpportunityAction(
  id: string,
  prevState: OpportunityFormState,
  formData: FormData,
): Promise<OpportunityFormState> {
  const parsedId = opportunityIdSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      error: "Invalid opportunity ID.",
      values: snapshotFormValues(formData),
      attempt: (prevState.attempt ?? 0) + 1,
    };
  }

  try {
    await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", values: snapshotFormValues(formData), attempt: (prevState.attempt ?? 0) + 1 };
  }

  const result = await saveOpportunity(
    prevState,
    formData,
    async (data) => {
      const userId = await requireUserId();
      const existing = await db.opportunity.findUnique({ where: { id: parsedId.data }, select: { userId: true } });
      if (!existing || existing.userId !== userId) {
        throw new Error("NOT_FOUND");
      }
      await db.opportunity.update({ where: { id: parsedId.data }, data });
    },
    "Failed to update opportunity.",
  );

  if (result.error) {
    return result;
  }

  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${parsedId.data}`);
  redirect(`/opportunities/${parsedId.data}`);
}

export async function updateOpportunityStatusAction(
  id: string,
  nextStatus: string,
): Promise<{ ok: boolean; error?: string }> {
  const parsedId = opportunityIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { ok: false, error: "Invalid opportunity ID." };
  }

  if (!process.env.DATABASE_URL) {
    return { ok: false, error: "Database is not configured (missing DATABASE_URL)." };
  }

  const parsedStatus = opportunityStatusSchema.safeParse({ status: nextStatus });
  if (!parsedStatus.success) {
    return { ok: false, error: "Invalid status value." };
  }

  if (!process.env.DATABASE_URL) {
    return { ok: false, error: "Database is not configured (missing DATABASE_URL)." };
  }

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { ok: false, error: "Please sign in." };
  }

  try {
    const existing = await db.opportunity.findUnique({ where: { id: parsedId.data }, select: { userId: true } });
    if (!existing || existing.userId !== userId) {
      return { ok: false, error: "Opportunity not found." };
    }
    await db.opportunity.update({
      where: { id: parsedId.data },
      data: {
        status: parsedStatus.data.status,
        applicationStage: legacyStatusToStage(parsedStatus.data.status),
        stageUpdatedAt: new Date(),
      },
    });
  } catch {
    return { ok: false, error: "Could not update status." };
  }

  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${parsedId.data}`);
  return { ok: true };
}

export async function deleteOpportunityAction(
  id: string,
): Promise<{ ok: false; error: string }> {
  const parsedId = opportunityIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { ok: false, error: "Invalid opportunity ID." };
  }

  if (!process.env.DATABASE_URL) {
    return { ok: false, error: "Database is not configured (missing DATABASE_URL)." };
  }

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { ok: false, error: "Please sign in." };
  }

  try {
    const existing = await db.opportunity.findUnique({ where: { id: parsedId.data }, select: { userId: true } });
    if (!existing || existing.userId !== userId) {
      return { ok: false, error: "Opportunity not found." };
    }
    await db.opportunity.delete({
      where: { id: parsedId.data },
    });
  } catch {
    return { ok: false, error: "Failed to delete opportunity." };
  }

  revalidatePath("/opportunities");
  redirect("/opportunities");
}
