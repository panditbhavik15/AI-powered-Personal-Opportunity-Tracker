// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { getDaysRemaining, getDeadlineBadge } from "@/lib/deadline";
import { STATUS_LABELS, type OpportunityStatusValue } from "@/lib/validators/opportunity";

const STATUS_CLASSES: Record<OpportunityStatusValue, string> = {
  DISCOVERED:
    "bg-base-100 text-base-800 border-base-300 dark:bg-base-800 dark:text-base-100 dark:border-base-700",
  SAVING:
    "bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950 dark:text-sky-200 dark:border-sky-800",
  APPLIED:
    "bg-accent-50 text-accent-900 border-accent-200 dark:bg-accent-900/40 dark:text-accent-100 dark:border-accent-700",
  INTERVIEWING:
    "bg-purple-50 text-purple-900 border-purple-200 dark:bg-purple-950 dark:text-purple-200 dark:border-purple-800",
  OFFER:
    "bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800",
  REJECTED:
    "bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-800",
  CLOSED:
    "bg-base-200 text-base-800 border-base-300 dark:bg-base-800 dark:text-base-200 dark:border-base-700",
};

export function StatusBadge({ status }: { status: OpportunityStatusValue }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function FitScoreBadge({ score }: { score: number }) {
  const tone =
    score >= 75
      ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
      : score >= 50
        ? "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200"
        : "border-base-300 bg-base-100 text-base-800 dark:border-base-700 dark:bg-base-800 dark:text-base-100";
  return (
    <span
      title="Fit score from your profile"
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}
    >
      Fit {score}
    </span>
  );
}

export function DeadlineBadge({
  deadline,
  status,
  showDays = false,
}: {
  deadline: Date | string | null;
  status: OpportunityStatusValue;
  showDays?: boolean;
}) {
  const badge = getDeadlineBadge(deadline, status);
  if (badge === "EXPIRED") {
    return (
      <span className="inline-flex items-center rounded-full border border-red-300 bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
        Expired
      </span>
    );
  }
  if (badge === "CLOSING_SOON" && deadline) {
    const days = getDaysRemaining(deadline);
    const label = showDays
      ? days === 0
        ? "Closing today"
        : `Closing soon (${days}d)`
      : "Closing soon";
    return (
      <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        {label}
      </span>
    );
  }
  return null;
}
