"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  extractOpportunityFormInput,
  opportunitySchema,
  opportunityStatusSchema,
} from "@/lib/validators/opportunity";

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
  status: string;
  notes: string;
}

export interface OpportunityFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: OpportunityFormValues;
  attempt?: number;
}

function collectFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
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
    status: str("status") || "DISCOVERED",
    notes: str("notes"),
  };
}

function isUniqueUrlConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function createOpportunityAction(
  prevState: OpportunityFormState,
  formData: FormData,
): Promise<OpportunityFormState> {
  const values = snapshotFormValues(formData);
  const attempt = (prevState.attempt ?? 0) + 1;
  const parsed = opportunitySchema.safeParse(extractOpportunityFormInput(formData));

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
      values,
      attempt,
    };
  }

  try {
    await db.opportunity.create({
      data: parsed.data,
    });
  } catch (error) {
    if (isUniqueUrlConflict(error)) {
      return {
        error: "An opportunity with this Source URL already exists.",
        fieldErrors: { sourceUrl: "This URL is already tracked." },
        values,
        attempt,
      };
    }
    return {
      error: "Failed to save opportunity. Check your database connection.",
      values,
      attempt,
    };
  }

  revalidatePath("/opportunities");
  redirect("/opportunities");
}

export async function updateOpportunityAction(
  id: string,
  prevState: OpportunityFormState,
  formData: FormData,
): Promise<OpportunityFormState> {
  const values = snapshotFormValues(formData);
  const attempt = (prevState.attempt ?? 0) + 1;
  const parsed = opportunitySchema.safeParse(extractOpportunityFormInput(formData));

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
      values,
      attempt,
    };
  }

  try {
    await db.opportunity.update({
      where: { id },
      data: parsed.data,
    });
  } catch (error) {
    if (isUniqueUrlConflict(error)) {
      return {
        error: "Another opportunity already uses this Source URL.",
        fieldErrors: { sourceUrl: "This URL is already tracked." },
        values,
        attempt,
      };
    }
    return {
      error: "Failed to update opportunity.",
      values,
      attempt,
    };
  }

  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${id}`);
  redirect(`/opportunities/${id}`);
}

export async function updateOpportunityStatusAction(
  id: string,
  nextStatus: string,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = opportunityStatusSchema.safeParse({ status: nextStatus });
  if (!parsed.success) {
    return { ok: false, error: "Invalid status value." };
  }

  try {
    await db.opportunity.update({
      where: { id },
      data: { status: parsed.data.status },
    });
  } catch {
    return { ok: false, error: "Could not update status." };
  }

  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${id}`);
  return { ok: true };
}

export async function deleteOpportunityAction(id: string): Promise<{ error?: string }> {
  try {
    await db.opportunity.delete({
      where: { id },
    });
  } catch {
    return { error: "Failed to delete opportunity." };
  }

  revalidatePath("/opportunities");
  redirect("/opportunities");
}
