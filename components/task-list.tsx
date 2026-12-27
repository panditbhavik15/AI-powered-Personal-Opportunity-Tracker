"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  deleteTaskAction,
  toggleTaskAction,
} from "@/lib/actions/application";

export interface TaskListItem {
  id: string;
  title: string;
  kind: string;
  completed: boolean;
  dueDate: string | null;
  opportunityId?: string;
  opportunityTitle?: string;
}

function dateLabel(iso: string | null): string {
  if (!iso) return "No due date";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "No due date";
  return date.toISOString().slice(0, 10);
}

export function TaskList({
  tasks,
  allowDelete = true,
  showOpportunity = false,
}: {
  tasks: TaskListItem[];
  allowDelete?: boolean;
  showOpportunity?: boolean;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onToggle(task: TaskListItem) {
    setBusyId(task.id);
    setError(null);
    const result = await toggleTaskAction(task.id, !task.completed);
    if (!result.ok) setError(result.error ?? "Could not update the task.");
    setBusyId(null);
    router.refresh();
  }

  async function onDelete(task: TaskListItem) {
    setBusyId(task.id);
    setError(null);
    const result = await deleteTaskAction(task.id);
    if (!result.ok) setError(result.error ?? "Could not delete the task.");
    setBusyId(null);
    router.refresh();
  }

  if (tasks.length === 0) {
    return (
      <p className="text-sm text-base-600 dark:text-base-300">
        No preparation tasks or checklist items yet.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {error && (
        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <ul className="divide-y divide-base-100 rounded-lg border border-base-200 dark:divide-base-800 dark:border-base-800">
        {tasks.map((task) => (
          <li
            key={task.id}
            className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
          >
            <div className="flex min-w-0 items-start gap-2">
              <input
                id={`task-${task.id}`}
                type="checkbox"
                checked={task.completed}
                disabled={busyId === task.id}
                onChange={() => onToggle(task)}
                className="mt-0.5 h-4 w-4 rounded border-base-300 text-accent-600 dark:border-base-700"
              />
              <label htmlFor={`task-${task.id}`} className="min-w-0">
                <span
                  className={
                    task.completed
                      ? "text-base-500 line-through dark:text-base-400"
                      : "font-medium text-base-900 dark:text-base-100"
                  }
                >
                  {task.title}
                </span>
                <span className="mt-0.5 block text-xs text-base-600 dark:text-base-400">
                  {task.kind === "CHECKLIST" ? "Checklist" : "Task"} · due{" "}
                  {dateLabel(task.dueDate)}
                  {showOpportunity && task.opportunityTitle
                    ? ` · ${task.opportunityTitle}`
                    : ""}
                </span>
              </label>
            </div>
            {allowDelete && (
              <button
                type="button"
                disabled={busyId === task.id}
                onClick={() => onDelete(task)}
                className="rounded-md border border-base-300 px-2 py-1 text-xs font-medium text-base-700 hover:bg-base-100 disabled:opacity-60 dark:border-base-700 dark:text-base-200 dark:hover:bg-base-800"
              >
                Delete task
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
