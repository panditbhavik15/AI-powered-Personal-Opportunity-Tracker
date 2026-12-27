"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import { zonedDateTimeLocalToUtc } from "@/lib/deadline";
import { analyzeSkillGap } from "@/lib/skill-gap";
import { parseStringList } from "@/lib/fit-score";
import { profileIntelligenceFromRecord } from "@/lib/profile";
import {
  APPLICATION_STAGES,
  TASK_KIND_VALUES,
  isApplicationStage,
  stageToLegacyStatus,
  type ApplicationStageValue,
  type TaskKindValue,
} from "@/lib/applications";
import { opportunityIdSchema } from "@/lib/validators/opportunity";

export interface ApplicationFormState {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  values?: {
    applicationStage: string;
    applicationNotes: string;
    interviewDate: string;
    outcomeNotes: string;
  };
  attempt?: number;
}

export interface TaskFormState {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  values?: { title: string; kind: string; dueDate: string };
  attempt?: number;
}

const applicationFormSchema = z.object({
  opportunityId: z.string().trim().min(1, "Opportunity is required."),
  applicationStage: z.enum(APPLICATION_STAGES),
  applicationNotes: z.string().trim().max(5000, "Notes are too long."),
  interviewDate: z.string().trim().max(40),
  outcomeNotes: z.string().trim().max(3000, "Outcome notes are too long."),
});

const taskFormSchema = z.object({
  opportunityId: z.string().trim().min(1, "Opportunity is required."),
  title: z.string().trim().min(1, "Task title is required.").max(200, "Task title is too long."),
  kind: z.enum(TASK_KIND_VALUES).default("TASK"),
  dueDate: z.string().trim().max(40),
});

function fieldErrors<T>(error: z.ZodError<T>): Record<string, string> {
  const flattened = z.flattenError(error).fieldErrors as Record<
    string,
    string[] | undefined
  >;
  const result: Record<string, string> = {};
  for (const [key, messages] of Object.entries(flattened)) {
    if (messages?.[0]) result[key] = messages[0];
  }
  return result;
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function revalidateApplication(opportunityId?: string): void {
  revalidatePath("/");
  revalidatePath("/applications");
  revalidatePath("/opportunities");
  if (opportunityId) revalidatePath(`/opportunities/${opportunityId}`);
}

function isAppliedStage(stage: ApplicationStageValue): boolean {
  return ["APPLIED", "ASSESSMENT", "INTERVIEW", "SELECTED"].includes(stage);
}

export async function updateApplicationAction(
  prevState: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const raw = {
    opportunityId: formValue(formData, "opportunityId"),
    applicationStage: formValue(formData, "applicationStage"),
    applicationNotes: formValue(formData, "applicationNotes"),
    interviewDate: formValue(formData, "interviewDate"),
    outcomeNotes: formValue(formData, "outcomeNotes"),
  };
  const attempt = (prevState.attempt ?? 0) + 1;
  const values = {
    applicationStage: raw.applicationStage,
    applicationNotes: raw.applicationNotes,
    interviewDate: raw.interviewDate,
    outcomeNotes: raw.outcomeNotes,
  };

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", values, attempt };
  }

  const parsed = applicationFormSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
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
  const idCheck = opportunityIdSchema.safeParse(parsed.data.opportunityId);
  if (!idCheck.success) {
    return { error: "Invalid opportunity ID.", values, attempt };
  }

  try {
    const existing = await db.opportunity.findUnique({
      where: { id: idCheck.data },
      select: {
        userId: true,
        deadlineTimezone: true,
        appliedAt: true,
        outcomeAt: true,
      },
    });
    if (!existing || existing.userId !== userId) {
      return { error: "Opportunity not found.", values, attempt };
    }

    let interviewDate: Date | null = null;
    if (parsed.data.interviewDate) {
      const parsedDate = zonedDateTimeLocalToUtc(
        parsed.data.interviewDate,
        existing.deadlineTimezone || "UTC",
      );
      if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
        return {
          error: "Please fix the highlighted fields.",
          fieldErrors: { interviewDate: "Enter a valid interview date and time." },
          values,
          attempt,
        };
      }
      interviewDate = parsedDate;
    }

    const stage = parsed.data.applicationStage as ApplicationStageValue;
    const now = new Date();
    const reachesApplied = isAppliedStage(stage);
    const reachesOutcome = stage === "SELECTED" || stage === "REJECTED";

    await db.opportunity.update({
      where: { id: idCheck.data },
      data: {
        applicationStage: stage,
        status: stageToLegacyStatus(stage),
        applicationNotes: parsed.data.applicationNotes || null,
        interviewDate,
        outcomeNotes: parsed.data.outcomeNotes || null,
        stageUpdatedAt: now,
        appliedAt: reachesApplied ? existing.appliedAt ?? now : existing.appliedAt ?? null,
        outcomeAt: reachesOutcome ? existing.outcomeAt ?? now : null,
      },
    });
  } catch (error) {
    console.error("updateApplicationAction database write failed:", error);
    return { error: "Failed to update the application. Try again.", values, attempt };
  }

  revalidateApplication(idCheck.data);
  return {
    success: "Application updated.",
    values,
    attempt,
  };
}

export async function updateApplicationStageQuickAction(
  id: string,
  nextStage: string,
): Promise<{ ok: boolean; error?: string }> {
  const parsedId = opportunityIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid opportunity ID." };
  if (!isApplicationStage(nextStage)) return { ok: false, error: "Invalid application stage." };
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
    const existing = await db.opportunity.findUnique({
      where: { id: parsedId.data },
      select: { userId: true, appliedAt: true, outcomeAt: true },
    });
    if (!existing || existing.userId !== userId) {
      return { ok: false, error: "Opportunity not found." };
    }
    const now = new Date();
    const reachesApplied = isAppliedStage(nextStage);
    const reachesOutcome = nextStage === "SELECTED" || nextStage === "REJECTED";
    await db.opportunity.update({
      where: { id: parsedId.data },
      data: {
        applicationStage: nextStage,
        status: stageToLegacyStatus(nextStage),
        stageUpdatedAt: now,
        appliedAt: reachesApplied ? existing.appliedAt ?? now : existing.appliedAt ?? null,
        outcomeAt: reachesOutcome ? existing.outcomeAt ?? now : null,
      },
    });
  } catch (error) {
    console.error("updateApplicationStageQuickAction failed:", error);
    return { ok: false, error: "Could not update the application stage." };
  }

  revalidateApplication(parsedId.data);
  return { ok: true };
}

function parseDueDate(raw: string, timezone = "UTC"): Date | null | "invalid" {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const date = zonedDateTimeLocalToUtc(`${trimmed}T23:59`, timezone);
    return date && !Number.isNaN(date.getTime()) ? date : "invalid";
  }
  const date = zonedDateTimeLocalToUtc(trimmed, timezone);
  return date && !Number.isNaN(date.getTime()) ? date : "invalid";
}

export async function addTaskAction(
  prevState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const raw = {
    opportunityId: formValue(formData, "opportunityId"),
    title: formValue(formData, "title"),
    kind: formValue(formData, "kind") || "TASK",
    dueDate: formValue(formData, "dueDate"),
  };
  const attempt = (prevState.attempt ?? 0) + 1;
  const values = { title: raw.title, kind: raw.kind, dueDate: raw.dueDate };

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", values, attempt };
  }
  const parsed = taskFormSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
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
  const idCheck = opportunityIdSchema.safeParse(parsed.data.opportunityId);
  if (!idCheck.success) {
    return { error: "Invalid opportunity ID.", values, attempt };
  }

  try {
    const existing = await db.opportunity.findUnique({
      where: { id: idCheck.data },
      select: { userId: true, deadlineTimezone: true },
    });
    if (!existing || existing.userId !== userId) {
      return { error: "Opportunity not found.", values, attempt };
    }
    const dueDate = parseDueDate(parsed.data.dueDate, existing.deadlineTimezone || "UTC");
    if (dueDate === "invalid") {
      return {
        error: "Please fix the highlighted fields.",
        fieldErrors: { dueDate: "Enter a valid due date." },
        values,
        attempt,
      };
    }
    await db.applicationTask.create({
      data: {
        userId,
        opportunityId: idCheck.data,
        kind: parsed.data.kind,
        title: parsed.data.title,
        dueDate,
      },
    });
  } catch (error) {
    console.error("addTaskAction database write failed:", error);
    return { error: "Failed to add the task. Try again.", values, attempt };
  }

  revalidateApplication(idCheck.data);
  return { success: "Task added.", values: { title: "", kind: "TASK", dueDate: "" }, attempt };
}

export async function toggleTaskAction(
  taskId: string,
  completed: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const parsedId = opportunityIdSchema.safeParse(taskId);
  if (!parsedId.success) return { ok: false, error: "Invalid task ID." };
  if (typeof completed !== "boolean") return { ok: false, error: "Invalid task state." };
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
    const task = await db.applicationTask.findUnique({
      where: { id: parsedId.data },
      select: { userId: true, opportunityId: true },
    });
    if (!task || task.userId !== userId) return { ok: false, error: "Task not found." };
    await db.applicationTask.update({
      where: { id: parsedId.data },
      data: { completed, completedAt: completed ? new Date() : null },
    });
    revalidateApplication(task.opportunityId);
    return { ok: true };
  } catch (error) {
    console.error("toggleTaskAction failed:", error);
    return { ok: false, error: "Could not update the task." };
  }
}

export async function deleteTaskAction(
  taskId: string,
): Promise<{ ok: boolean; error?: string }> {
  const parsedId = opportunityIdSchema.safeParse(taskId);
  if (!parsedId.success) return { ok: false, error: "Invalid task ID." };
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
    const task = await db.applicationTask.findUnique({
      where: { id: parsedId.data },
      select: { userId: true, opportunityId: true },
    });
    if (!task || task.userId !== userId) return { ok: false, error: "Task not found." };
    await db.applicationTask.delete({ where: { id: parsedId.data } });
    revalidateApplication(task.opportunityId);
    return { ok: true };
  } catch (error) {
    console.error("deleteTaskAction failed:", error);
    return { ok: false, error: "Could not delete the task." };
  }
}

export async function addPrepTasksAction(
  prevState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const attempt = (prevState.attempt ?? 0) + 1;
  const idCheck = opportunityIdSchema.safeParse(formValue(formData, "opportunityId"));
  if (!idCheck.success) return { error: "Invalid opportunity ID.", attempt };

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { error: "Please sign in to continue.", attempt };
  }
  if (!process.env.DATABASE_URL) {
    return { error: "Database is not configured (missing DATABASE_URL).", attempt };
  }

  try {
    const [opportunity, profile, existingTasks] = await Promise.all([
      db.opportunity.findUnique({ where: { id: idCheck.data } }),
      db.userProfile.findUnique({ where: { userId } }),
      db.applicationTask.findMany({
        where: { opportunityId: idCheck.data },
        select: { title: true },
      }),
    ]);
    if (!opportunity || opportunity.userId !== userId) {
      return { error: "Opportunity not found.", attempt };
    }
    const gap = analyzeSkillGap(profileIntelligenceFromRecord(profile), {
      title: opportunity.title,
      organization: opportunity.organization,
      category: opportunity.category,
      eligibility: opportunity.eligibility,
      notes: opportunity.notes,
      sourceText: opportunity.sourceText,
      requiredDocuments: opportunity.requiredDocuments,
      requiredSkills: opportunity.requiredSkills,
      deadline: opportunity.deadline,
    });
    const existingTitles = new Set(existingTasks.map((task) => task.title.toLowerCase()));
    const toCreate = gap.checklist
      .filter((item) => !existingTitles.has(item.title.toLowerCase()))
      .map((item) => ({
        userId,
        opportunityId: opportunity.id,
        kind: (item.relatedSkill ? "TASK" : "CHECKLIST") as TaskKindValue,
        title: item.title,
        dueDate: item.dueDate ? new Date(item.dueDate) : null,
      }));
    if (toCreate.length > 0) {
      await db.applicationTask.createMany({ data: toCreate });
    }
    revalidateApplication(opportunity.id);
    return {
      success:
        toCreate.length > 0
          ? `Added ${toCreate.length} preparation task${toCreate.length === 1 ? "" : "s"}.`
          : "The checklist tasks are already added.",
      attempt,
    };
  } catch (error) {
    console.error("addPrepTasksAction failed:", error);
    return { error: "Could not add the preparation tasks.", attempt };
  }
}
