// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ApplicationFilters } from "@/components/application-filters";
import { ApplicationStageSelect } from "@/components/application-stage-select";
import { DbSetupBanner } from "@/components/db-setup-banner";
import { TaskList, type TaskListItem } from "@/components/task-list";
import { db } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { formatDeadlineInTimezone, getDaysRemaining } from "@/lib/deadline";
import {
  APPLICATION_STAGE_DESCRIPTIONS,
  APPLICATION_STAGE_LABELS,
  APPLICATION_STAGES,
  computeApplicationAnalytics,
  type ApplicationRecord,
  type ApplicationStageValue,
  type ApplicationTaskRecord,
} from "@/lib/applications";
import {
  CATEGORY_LABELS,
  CATEGORY_VALUES,
  type CategoryValue,
} from "@/lib/validators/opportunity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Applications — OpportunityOS",
  description:
    "Track application stages, notes, deadlines, tasks, checklists, interviews, and outcomes.",
};

const filterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  stage: z.enum(APPLICATION_STAGES).optional(),
  category: z.enum(CATEGORY_VALUES).optional(),
  sort: z.enum(["deadline", "updated", "stage"]).optional(),
});

function firstParam(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }
  const params = await searchParams;
  const parsed = filterSchema.safeParse({
    q: firstParam(params.q),
    stage: firstParam(params.stage),
    category: firstParam(params.category),
    sort: firstParam(params.sort),
  });
  const filters = parsed.success ? parsed.data : {};
  const sort = filters.sort ?? "deadline";
  const isDbConfigured = Boolean(process.env.DATABASE_URL);

  let opportunities: Array<{
    id: string;
    title: string;
    organization: string;
    category: CategoryValue;
    applicationStage: ApplicationStageValue;
    deadline: Date | null;
    deadlineTimezone: string;
    interviewDate: Date | null;
    applicationNotes: string | null;
    stageUpdatedAt: Date;
    createdAt: Date;
    appliedAt: Date | null;
    outcomeAt: Date | null;
    tasks: ApplicationTaskRecord[];
  }> = [];
  let allTasks: Array<ApplicationTaskRecord & { opportunityTitle?: string }> = [];
  let analyticsRecords: ApplicationRecord[] = [];

  if (isDbConfigured) {
    try {
      const records = await db.opportunity.findMany({
        where: {
          userId: session.userId,
          ...(filters.stage ? { applicationStage: filters.stage } : {}),
          ...(filters.category ? { category: filters.category } : {}),
          ...(filters.q
            ? {
                OR: [
                  { title: { contains: filters.q } },
                  { organization: { contains: filters.q } },
                  { applicationNotes: { contains: filters.q } },
                  { notes: { contains: filters.q } },
                ],
              }
            : {}),
        },
        orderBy:
          sort === "updated"
            ? [{ stageUpdatedAt: "desc" }]
            : sort === "stage"
              ? [{ applicationStage: "asc" }, { deadline: { sort: "asc", nulls: "last" } }]
              : [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
        include: {
          tasks: { orderBy: [{ completed: "asc" }, { dueDate: "asc" }] },
        },
      });
      opportunities = records as unknown as typeof opportunities;
      const [taskRows, analyticsRows] = await Promise.all([
        db.applicationTask.findMany({
          where: { userId: session.userId },
          orderBy: [{ completed: "asc" }, { dueDate: "asc" }],
          take: 200,
          include: { opportunity: { select: { title: true } } },
        }),
        db.opportunity.findMany({
          where: { userId: session.userId },
          select: {
            id: true,
            title: true,
            organization: true,
            category: true,
            applicationStage: true,
            deadline: true,
            appliedAt: true,
            outcomeAt: true,
            stageUpdatedAt: true,
            interviewDate: true,
            createdAt: true,
          },
        }),
      ]);
      allTasks = taskRows.map(({ opportunity, ...task }) => ({
        ...(task as unknown as ApplicationTaskRecord),
        opportunityTitle: opportunity?.title ?? "",
      }));
      analyticsRecords = analyticsRows as unknown as ApplicationRecord[];
    } catch (error) {
      console.error("ApplicationsPage database query failed:", error);
      throw new Error("Unable to load application data from the database.");
    }
  }

  // Pipeline analytics always reflect the whole tracked pipeline, not the
  // currently filtered list.
  const analytics = computeApplicationAnalytics(analyticsRecords, allTasks);

  const allTasksForList: TaskListItem[] = allTasks
    .filter((task) => !task.completed)
    .slice(0, 20)
    .map((task) => ({
      id: task.id,
      title: task.title,
      kind: task.kind ?? "TASK",
      completed: task.completed,
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString() : null,
      opportunityId: task.opportunityId,
      opportunityTitle: task.opportunityTitle,
    }));

  return (
    <div className="space-y-6">
      {!isDbConfigured && <DbSetupBanner />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Application Command Center
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Track each opportunity from saved to outcome, with notes, preparation
            tasks, checklists, and interview dates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/opportunities/import"
            className="rounded-md bg-accent-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-accent-700"
          >
            Import opportunity
          </Link>
          <Link
            href="/opportunities/new"
            className="rounded-md border border-base-300 bg-white px-3.5 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800"
          >
            Add manually
          </Link>
        </div>
      </div>

      <section
        aria-labelledby="application-analytics-heading"
        className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
      >
        <h2
          id="application-analytics-heading"
          className="text-lg font-semibold text-base-900 dark:text-base-100"
        >
          Pipeline analytics
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <div className="rounded-lg border border-base-200 p-3 dark:border-base-800">
            <p className="text-xs text-base-600 dark:text-base-300">Total tracked</p>
            <p className="text-2xl font-semibold text-base-900 dark:text-base-100">{analytics.total}</p>
          </div>
          <div className="rounded-lg border border-base-200 p-3 dark:border-base-800">
            <p className="text-xs text-base-600 dark:text-base-300">Active</p>
            <p className="text-2xl font-semibold text-base-900 dark:text-base-100">{analytics.active}</p>
          </div>
          <div className="rounded-lg border border-base-200 p-3 dark:border-base-800">
            <p className="text-xs text-base-600 dark:text-base-300">Applied or later</p>
            <p className="text-2xl font-semibold text-base-900 dark:text-base-100">{analytics.applied}</p>
          </div>
          <div className="rounded-lg border border-base-200 p-3 dark:border-base-800">
            <p className="text-xs text-base-600 dark:text-base-300">Interviews</p>
            <p className="text-2xl font-semibold text-base-900 dark:text-base-100">{analytics.interviews}</p>
          </div>
          <div className="rounded-lg border border-base-200 p-3 dark:border-base-800">
            <p className="text-xs text-base-600 dark:text-base-300">Selected</p>
            <p className="text-2xl font-semibold text-base-900 dark:text-base-100">{analytics.selected}</p>
          </div>
          <div className="rounded-lg border border-base-200 p-3 dark:border-base-800">
            <p className="text-xs text-base-600 dark:text-base-300">Deadlines in 7 days</p>
            <p className="text-2xl font-semibold text-base-900 dark:text-base-100">{analytics.upcomingDeadlines}</p>
          </div>
          <div className="rounded-lg border border-base-200 p-3 dark:border-base-800">
            <p className="text-xs text-base-600 dark:text-base-300">Task completion</p>
            <p className="text-2xl font-semibold text-base-900 dark:text-base-100">
              {analytics.taskCompletionRate === null ? "—" : `${analytics.taskCompletionRate}%`}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {APPLICATION_STAGES.map((stage) => (
            <Link
              key={stage}
              href={`/applications?stage=${stage}`}
              className="rounded-lg border border-base-200 p-3 hover:border-accent-500 dark:border-base-800"
            >
              <p className="text-xs font-medium text-base-600 dark:text-base-300">
                {APPLICATION_STAGE_LABELS[stage]}
              </p>
              <p className="text-xl font-semibold text-base-900 dark:text-base-100">
                {analytics.byStage[stage]}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <ApplicationFilters
        query={filters.q ?? ""}
        stage={filters.stage}
        category={filters.category}
        sort={sort}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="application-list-heading" className="space-y-3 lg:col-span-2">
          <h2
            id="application-list-heading"
            className="text-lg font-semibold text-base-900 dark:text-base-100"
          >
            Applications ({opportunities.length})
          </h2>
          {opportunities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-base-300 bg-white p-8 text-center text-sm text-base-600 dark:border-base-700 dark:bg-base-900 dark:text-base-300">
              {isDbConfigured
                ? "No applications match these filters."
                : "Connect a database to start tracking applications."}
            </div>
          ) : (
            <ul className="space-y-3">
              {opportunities.map((item) => {
                const pending = item.tasks.filter((task) => !task.completed).length;
                const done = item.tasks.length - pending;
                const days =
                  item.deadline && !["SELECTED", "REJECTED"].includes(item.applicationStage)
                    ? getDaysRemaining(item.deadline)
                    : null;
                return (
                  <li
                    key={item.id}
                    className="space-y-3 rounded-xl border border-base-200 bg-white p-4 dark:border-base-800 dark:bg-base-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-base-900 dark:text-base-100">
                          <Link
                            href={`/opportunities/${item.id}`}
                            className="hover:text-accent-600 hover:underline dark:hover:text-accent-400"
                          >
                            {item.title}
                          </Link>
                        </h3>
                        <p className="text-xs text-base-600 dark:text-base-300">
                          {item.organization} · {CATEGORY_LABELS[item.category]}
                        </p>
                      </div>
                      <ApplicationStageSelect
                        id={item.id}
                        currentStage={item.applicationStage}
                      />
                    </div>
                    <p className="text-xs text-base-600 dark:text-base-300">
                      {APPLICATION_STAGE_DESCRIPTIONS[item.applicationStage]}
                    </p>
                    <div className="grid gap-2 text-xs text-base-600 sm:grid-cols-2 dark:text-base-300">
                      <p>
                        <span className="font-medium text-base-800 dark:text-base-200">Deadline: </span>
                        {item.deadline
                          ? `${formatDeadlineInTimezone(item.deadline, item.deadlineTimezone)}${days !== null ? ` (${days < 0 ? `${Math.abs(days)}d ago` : days === 0 ? "today" : `${days}d left`})` : ""}`
                          : "No deadline"}
                      </p>
                      <p>
                        <span className="font-medium text-base-800 dark:text-base-200">Interview: </span>
                        {item.interviewDate
                          ? formatDeadlineInTimezone(item.interviewDate, item.deadlineTimezone)
                          : "Not scheduled"}
                      </p>
                      <p>
                        <span className="font-medium text-base-800 dark:text-base-200">Tasks: </span>
                        {done}/{item.tasks.length} complete
                        {pending > 0 ? ` · ${pending} pending` : ""}
                      </p>
                      <p className="truncate">
                        <span className="font-medium text-base-800 dark:text-base-200">Notes: </span>
                        {item.applicationNotes?.trim() || "No notes yet"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="space-y-4">
          <section
            aria-labelledby="open-tasks-heading"
            className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
          >
            <h2
              id="open-tasks-heading"
              className="text-base font-semibold text-base-900 dark:text-base-100"
            >
              Open preparation tasks
            </h2>
            <div className="mt-3">
              {allTasksForList.length === 0 ? (
                <p className="text-sm text-base-600 dark:text-base-300">
                  No open tasks. Open an opportunity and add its checklist from the
                  Skill Gap panel.
                </p>
              ) : (
                <TaskList tasks={allTasksForList} allowDelete={false} showOpportunity />
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
