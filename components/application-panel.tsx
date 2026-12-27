"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { SubmitButton } from "@/components/submit-button";
import { TaskList, type TaskListItem } from "@/components/task-list";
import {
  addTaskAction,
  updateApplicationAction,
} from "@/lib/actions/application";
import {
  APPLICATION_STAGE_DESCRIPTIONS,
  APPLICATION_STAGE_LABELS,
  APPLICATION_STAGES,
  TASK_KIND_LABELS,
  TASK_KIND_VALUES,
} from "@/lib/applications";

const INPUT_CLASS =
  "w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 placeholder:text-base-400 aria-[invalid=true]:border-red-600 dark:border-base-700 dark:bg-base-950 dark:text-base-100 dark:aria-[invalid=true]:border-red-500";

export interface ApplicationPanelProps {
  opportunityId: string;
  stage: string;
  applicationNotes: string;
  interviewDate: string;
  outcomeNotes: string;
  timezone: string;
  tasks: TaskListItem[];
}

export function ApplicationPanel({
  opportunityId,
  stage,
  applicationNotes,
  interviewDate,
  outcomeNotes,
  timezone,
  tasks,
}: ApplicationPanelProps) {
  const router = useRouter();
  const [appState, appAction] = useActionState(updateApplicationAction, {});
  const [taskState, taskAction] = useActionState(addTaskAction, {});
  const values = appState.values ?? {
    applicationStage: stage,
    applicationNotes,
    interviewDate,
    outcomeNotes,
  };
  const taskValues = taskState.values ?? { title: "", kind: "TASK", dueDate: "" };

  useEffect(() => {
    if (appState.success) router.refresh();
  }, [appState.success, router]);
  useEffect(() => {
    if (taskState.success) router.refresh();
  }, [taskState.success, router]);

  return (
    <section
      aria-labelledby="application-heading"
      className="space-y-5 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="application-heading"
          className="text-base font-semibold text-base-900 dark:text-base-100"
        >
          Application Command Center
        </h2>
        <Link
          href="/applications"
          className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-400"
        >
          View all applications
        </Link>
      </div>

      <form action={appAction} className="space-y-3">
        <input type="hidden" name="opportunityId" value={opportunityId} />
        {appState.error && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
          >
            {appState.error}
          </p>
        )}
        {appState.success && (
          <p
            role="status"
            className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
          >
            {appState.success}
          </p>
        )}

        <div>
          <label
            htmlFor="applicationStage"
            className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
          >
            Application stage
          </label>
          <select
            id="applicationStage"
            name="applicationStage"
            defaultValue={values.applicationStage}
            className={INPUT_CLASS}
          >
            {APPLICATION_STAGES.map((value) => (
              <option key={value} value={value}>
                {APPLICATION_STAGE_LABELS[value]}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-base-500 dark:text-base-400">
            Saved → Preparing → Ready to apply → Applied → Assessment → Interview → Selected / Rejected
          </p>
        </div>

        <div>
          <label
            htmlFor="interviewDate"
            className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
          >
            Interview date (optional, {timezone})
          </label>
          <input
            id="interviewDate"
            name="interviewDate"
            type="datetime-local"
            aria-invalid={Boolean(appState.fieldErrors?.interviewDate)}
            aria-describedby={
              appState.fieldErrors?.interviewDate ? "interviewDate-error" : undefined
            }
            defaultValue={values.interviewDate}
            className={INPUT_CLASS}
          />
          {appState.fieldErrors?.interviewDate && (
            <p
              id="interviewDate-error"
              role="alert"
              className="mt-1 text-xs text-red-700 dark:text-red-300"
            >
              {appState.fieldErrors.interviewDate}
            </p>
          )}
          <p className="mt-1 text-xs text-base-500 dark:text-base-400">
            Readiness: {APPLICATION_STAGE_DESCRIPTIONS[values.applicationStage as keyof typeof APPLICATION_STAGE_DESCRIPTIONS] ?? ""}
          </p>
        </div>

        <div>
          <label
            htmlFor="applicationNotes"
            className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
          >
            Application notes
          </label>
          <textarea
            id="applicationNotes"
            name="applicationNotes"
            rows={3}
            defaultValue={values.applicationNotes}
            placeholder="Referral contacts, portal login notes, documents sent..."
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="outcomeNotes"
            className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
          >
            Outcome notes (optional)
          </label>
          <textarea
            id="outcomeNotes"
            name="outcomeNotes"
            rows={2}
            defaultValue={values.outcomeNotes}
            placeholder="Interview feedback, offer details, rejection reason..."
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex justify-end">
          <SubmitButton label="Save application" />
        </div>
      </form>

      <div className="space-y-3 border-t border-base-200 pt-4 dark:border-base-800">
        <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
          Preparation tasks and checklist
        </h3>
        <TaskList tasks={tasks} />
        <form
          key={taskState.attempt ?? 0}
          action={taskAction}
          className="space-y-2 rounded-lg border border-base-200 p-3 dark:border-base-800"
        >
          <input type="hidden" name="opportunityId" value={opportunityId} />
          {taskState.error && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              {taskState.error}
            </p>
          )}
          {taskState.success && (
            <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">
              {taskState.success}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="taskTitle"
                className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
              >
                New task title
              </label>
              <input
                id="taskTitle"
                name="title"
                type="text"
                required
                defaultValue={taskValues.title}
                placeholder="Update resume with the project"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label
                htmlFor="taskKind"
                className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
              >
                Item type
              </label>
              <select
                id="taskKind"
                name="kind"
                defaultValue={taskValues.kind}
                className={INPUT_CLASS}
              >
                {TASK_KIND_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {TASK_KIND_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <label
                htmlFor="taskDueDate"
                className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
              >
                Due date (optional)
              </label>
              <input
                id="taskDueDate"
                name="dueDate"
                type="date"
                defaultValue={taskValues.dueDate}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex items-end sm:col-span-2 sm:justify-end">
              <SubmitButton label="Add task" pendingLabel="Adding..." />
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
