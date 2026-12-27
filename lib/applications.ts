// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Pure helpers for the application command center: lifecycle stages, legacy
// status mapping, analytics, weekly progress, and next-action suggestions.

import { getDaysRemaining } from "@/lib/deadline";
import { missingProfileFields, type IntelligenceProfile } from "@/lib/profile";
import type { OpportunityStatusValue } from "@/lib/validators/opportunity";

export const APPLICATION_STAGES = [
  "SAVED",
  "PREPARING",
  "READY_TO_APPLY",
  "APPLIED",
  "ASSESSMENT",
  "INTERVIEW",
  "SELECTED",
  "REJECTED",
] as const;

export type ApplicationStageValue = (typeof APPLICATION_STAGES)[number];

export const APPLICATION_STAGE_LABELS: Record<ApplicationStageValue, string> = {
  SAVED: "Saved",
  PREPARING: "Preparing",
  READY_TO_APPLY: "Ready to apply",
  APPLIED: "Applied",
  ASSESSMENT: "Assessment",
  INTERVIEW: "Interview",
  SELECTED: "Selected",
  REJECTED: "Rejected",
};

export const APPLICATION_STAGE_DESCRIPTIONS: Record<ApplicationStageValue, string> = {
  SAVED: "Shortlisted and worth a closer look.",
  PREPARING: "Working on resume, skills, or documents.",
  READY_TO_APPLY: "Materials are ready; waiting to submit.",
  APPLIED: "Application submitted.",
  ASSESSMENT: "Online test, assignment, or screening in progress.",
  INTERVIEW: "Interview scheduled or in progress.",
  SELECTED: "Offer or selection received.",
  REJECTED: "Not selected or application closed.",
};

export const TASK_KIND_VALUES = ["TASK", "CHECKLIST"] as const;
export type TaskKindValue = (typeof TASK_KIND_VALUES)[number];
export const TASK_KIND_LABELS: Record<TaskKindValue, string> = {
  TASK: "Preparation task",
  CHECKLIST: "Application checklist",
};

const STAGE_TO_LEGACY: Record<ApplicationStageValue, OpportunityStatusValue> = {
  SAVED: "DISCOVERED",
  PREPARING: "SAVING",
  READY_TO_APPLY: "SAVING",
  APPLIED: "APPLIED",
  ASSESSMENT: "INTERVIEWING",
  INTERVIEW: "INTERVIEWING",
  SELECTED: "OFFER",
  REJECTED: "REJECTED",
};

const LEGACY_TO_STAGE: Record<OpportunityStatusValue, ApplicationStageValue> = {
  DISCOVERED: "SAVED",
  SAVING: "PREPARING",
  APPLIED: "APPLIED",
  INTERVIEWING: "INTERVIEW",
  OFFER: "SELECTED",
  REJECTED: "REJECTED",
  CLOSED: "REJECTED",
};

export function isApplicationStage(value: string): value is ApplicationStageValue {
  return (APPLICATION_STAGES as readonly string[]).includes(value);
}

export function stageToLegacyStatus(stage: ApplicationStageValue): OpportunityStatusValue {
  return STAGE_TO_LEGACY[stage];
}

export function legacyStatusToStage(status: OpportunityStatusValue): ApplicationStageValue {
  return LEGACY_TO_STAGE[status];
}

export interface ApplicationRecord {
  id: string;
  title: string;
  organization: string;
  category: string;
  applicationStage: string;
  deadline?: Date | string | null;
  appliedAt?: Date | string | null;
  outcomeAt?: Date | string | null;
  stageUpdatedAt?: Date | string | null;
  interviewDate?: Date | string | null;
  createdAt?: Date | string | null;
}

export interface ApplicationTaskRecord {
  id: string;
  kind?: string;
  title: string;
  completed: boolean;
  dueDate?: Date | string | null;
  completedAt?: Date | string | null;
  createdAt?: Date | string | null;
  opportunityId?: string;
}

export interface ApplicationAnalytics {
  total: number;
  byStage: Record<ApplicationStageValue, number>;
  active: number;
  applied: number;
  interviews: number;
  selected: number;
  rejected: number;
  upcomingDeadlines: number;
  overdueDeadlines: number;
  upcomingInterviews: number;
  responseRate: number | null;
  interviewRate: number | null;
  selectionRate: number | null;
  taskCompletionRate: number | null;
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function percent(part: number, total: number): number | null {
  return total > 0 ? Math.round((part / total) * 100) : null;
}

export function computeApplicationAnalytics(
  records: ApplicationRecord[],
  tasks: ApplicationTaskRecord[] = [],
  now: Date = new Date(),
): ApplicationAnalytics {
  const byStage = Object.fromEntries(
    APPLICATION_STAGES.map((stage) => [stage, 0]),
  ) as Record<ApplicationStageValue, number>;
  for (const record of records) {
    if (isApplicationStage(record.applicationStage)) {
      byStage[record.applicationStage] += 1;
    }
  }

  const applied = byStage.APPLIED + byStage.ASSESSMENT + byStage.INTERVIEW + byStage.SELECTED + byStage.REJECTED;
  // Count applications that were actually submitted for funnel rate metrics.
  const submitted = applied;
  const progressed = records.filter((record) =>
    ["ASSESSMENT", "INTERVIEW", "SELECTED"].includes(record.applicationStage),
  ).length;
  const interviews = records.filter((record) =>
    ["INTERVIEW", "SELECTED"].includes(record.applicationStage) ||
    toDate(record.interviewDate) !== null,
  ).length;
  const selected = byStage.SELECTED;
  const rejected = byStage.REJECTED;

  let upcomingDeadlines = 0;
  let overdueDeadlines = 0;
  let upcomingInterviews = 0;
  for (const record of records) {
    const stage = record.applicationStage;
    const done = stage === "SELECTED" || stage === "REJECTED";
    const interview = toDate(record.interviewDate);
    if (
      interview &&
      interview.getTime() >= now.getTime() &&
      !done
    ) {
      upcomingInterviews += 1;
    }
    if (stage === "APPLIED" || stage === "ASSESSMENT" || stage === "INTERVIEW") continue;
    const deadline = toDate(record.deadline);
    if (deadline && !done) {
      const days = getDaysRemaining(deadline, now);
      if (days < 0) overdueDeadlines += 1;
      else if (days <= 7) upcomingDeadlines += 1;
    }
  }

  const completedTasks = tasks.filter((task) => task.completed).length;

  return {
    total: records.length,
    byStage,
    active: records.filter((record) => !["SELECTED", "REJECTED"].includes(record.applicationStage)).length,
    applied,
    interviews,
    selected,
    rejected,
    upcomingDeadlines,
    overdueDeadlines,
    upcomingInterviews,
    responseRate: percent(progressed, submitted),
    interviewRate: percent(interviews, submitted),
    selectionRate: percent(selected, submitted),
    taskCompletionRate: percent(completedTasks, tasks.length),
  };
}

export interface WeeklyProgress {
  tasksCompleted: number;
  tasksCreated: number;
  stageChanges: number;
  applicationsSubmitted: number;
  deadlinesInNextSevenDays: number;
  interviewsInNextSevenDays: number;
}

export function computeWeeklyProgress(
  records: ApplicationRecord[],
  tasks: ApplicationTaskRecord[],
  now: Date = new Date(),
): WeeklyProgress {
  const windowStart = new Date(now.getTime() - 7 * 86_400_000);
  const inWindow = (value: Date | string | null | undefined): boolean => {
    const date = toDate(value);
    return date !== null && date.getTime() >= windowStart.getTime() && date.getTime() <= now.getTime();
  };
  const withinNextWeek = (value: Date | string | null | undefined): boolean => {
    const date = toDate(value);
    return date !== null && date.getTime() >= now.getTime() && date.getTime() <= now.getTime() + 7 * 86_400_000;
  };

  return {
    tasksCompleted: tasks.filter((task) => task.completed && inWindow(task.completedAt)).length,
    tasksCreated: tasks.filter((task) => inWindow(task.createdAt)).length,
    stageChanges: records.filter((record) => inWindow(record.stageUpdatedAt)).length,
    applicationsSubmitted: records.filter((record) => inWindow(record.appliedAt)).length,
    deadlinesInNextSevenDays: records.filter((record) => {
      if (["APPLIED", "ASSESSMENT", "INTERVIEW", "SELECTED", "REJECTED"].includes(record.applicationStage)) return false;
      const deadline = toDate(record.deadline);
      return deadline !== null && withinNextWeek(deadline);
    }).length,
    interviewsInNextSevenDays: records.filter((record) => withinNextWeek(record.interviewDate)).length,
  };
}

export interface NextAction {
  title: string;
  detail: string;
  href: string;
  priority: "high" | "medium" | "low";
}

export function buildNextActions(input: {
  records: ApplicationRecord[];
  tasks: ApplicationTaskRecord[];
  profile?: IntelligenceProfile | null;
  recommendations?: Array<{ opportunityId: string; score: number; reasons: string[] }>;
  now?: Date;
}): NextAction[] {
  const now = input.now ?? new Date();
  const actions: NextAction[] = [];
  const pendingTasks = input.tasks.filter((task) => !task.completed);
  const overdueTasks = pendingTasks.filter((task) => {
    const due = toDate(task.dueDate);
    return due !== null && due.getTime() < now.getTime();
  });
  const recordById = new Map(input.records.map((record) => [record.id, record]));

  for (const task of overdueTasks.slice(0, 2)) {
    const record = task.opportunityId ? recordById.get(task.opportunityId) : undefined;
    actions.push({
      title: `Overdue task: ${task.title}`,
      detail: record
        ? `Complete this task for ${record.title}.`
        : "Complete this overdue preparation task.",
      href: task.opportunityId ? `/opportunities/${task.opportunityId}` : "/applications",
      priority: "high",
    });
  }

  const urgent = input.records
    .filter((record) => !["SELECTED", "REJECTED", "APPLIED", "ASSESSMENT", "INTERVIEW"].includes(record.applicationStage))
    .map((record) => {
      const deadline = toDate(record.deadline);
      return { record, days: deadline ? getDaysRemaining(deadline, now) : null };
    })
    .filter((item): item is { record: ApplicationRecord; days: number } => item.days !== null && item.days >= 0 && item.days <= 7)
    .sort((a, b) => a.days - b.days);

  for (const item of urgent.slice(0, 2)) {
    actions.push({
      title: item.days === 0 ? `Deadline today: ${item.record.title}` : `Deadline in ${item.days} day${item.days === 1 ? "" : "s"}: ${item.record.title}`,
      detail: "Finish the checklist and submit before the saved deadline.",
      href: `/opportunities/${item.record.id}`,
      priority: item.days <= 2 ? "high" : "medium",
    });
  }

  for (const record of input.records) {
    const interview = toDate(record.interviewDate);
    if (interview && interview.getTime() >= now.getTime() && interview.getTime() <= now.getTime() + 7 * 86_400_000) {
      actions.push({
        title: `Prepare for interview: ${record.title}`,
        detail: "Review the role, your projects, and the preparation tasks.",
        href: `/opportunities/${record.id}`,
        priority: "high",
      });
      break;
    }
  }

  const missingFields = input.profile ? missingProfileFields(input.profile) : missingProfileFields(null);
  if (missingFields.length > 0 && actions.length < 5) {
    actions.push({
      title: "Complete your profile",
      detail: `Add ${missingFields.slice(0, 3).join(", ")} to improve eligibility checks and match scores.`,
      href: input.profile ? "/profile" : "/resume",
      priority: "medium",
    });
  }

  const topMatch = input.recommendations?.[0];
  if (topMatch && topMatch.score > 0 && actions.length < 5) {
    const record = recordById.get(topMatch.opportunityId);
    if (record) {
      actions.push({
        title: `Review a top match: ${record.title}`,
        detail: `Match score ${topMatch.score}. ${topMatch.reasons[0] ?? ""}`.trim(),
        href: `/opportunities/${record.id}`,
        priority: "medium",
      });
    }
  }

  if (pendingTasks.length > 0 && actions.length < 5) {
    actions.push({
      title: `${pendingTasks.length} pending preparation task${pendingTasks.length === 1 ? "" : "s"}`,
      detail: "Work through your checklist on the application command center.",
      href: "/applications",
      priority: "medium",
    });
  }

  const priorityRank = { high: 0, medium: 1, low: 2 } as const;
  return actions.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]).slice(0, 5);
}
