// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type {
  ConditionStatus,
  EligibilityOverall,
  EligibilityResult,
} from "@/lib/eligibility";

const OVERALL_TONE: Record<EligibilityOverall, string> = {
  ELIGIBLE:
    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  INELIGIBLE:
    "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  NEEDS_VERIFICATION:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
};

const OVERALL_LABEL: Record<EligibilityOverall, string> = {
  ELIGIBLE: "Eligible",
  INELIGIBLE: "Ineligible",
  NEEDS_VERIFICATION: "Needs verification",
};

const CONDITION_TONE: Record<ConditionStatus, string> = {
  met: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  not_met: "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  needs_verification:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
};

const CONDITION_LABEL: Record<ConditionStatus, string> = {
  met: "Met",
  not_met: "Not met",
  needs_verification: "Needs verification",
};

export function EligibilityBadge({ status }: { status: EligibilityOverall }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${OVERALL_TONE[status]}`}
    >
      {OVERALL_LABEL[status]}
    </span>
  );
}

export function EligibilityPanel({
  result,
  compact = false,
}: {
  result: EligibilityResult;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-base-600 dark:text-base-300">
        <EligibilityBadge status={result.status} />
        <span>{result.summary}</span>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="eligibility-heading"
      className="space-y-3 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="eligibility-heading"
          className="text-base font-semibold text-base-900 dark:text-base-100"
        >
          Eligibility Check
        </h2>
        <EligibilityBadge status={result.status} />
      </div>
      <p className="text-sm text-base-700 dark:text-base-300">{result.summary}</p>
      <p className="text-xs text-base-500 dark:text-base-400">
        Each condition is compared with your saved profile. Missing profile
        information is marked needs verification, not eligible.
      </p>
      <ul className="space-y-3">
        {result.conditions.map((condition) => (
          <li
            key={condition.id}
            className="rounded-lg border border-base-200 p-3 text-sm dark:border-base-800"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <span className="font-medium text-base-900 dark:text-base-100">
                {condition.requirement}
              </span>
              <span
                className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${CONDITION_TONE[condition.status]}`}
              >
                {CONDITION_LABEL[condition.status]}
              </span>
            </div>
            <p className="mt-1 text-base-700 dark:text-base-300">
              {condition.explanation}
            </p>
            <blockquote className="mt-2 border-l-2 border-base-300 pl-2 text-xs italic text-base-600 dark:border-base-700 dark:text-base-400">
              Source: &ldquo;{condition.evidence}&rdquo;
            </blockquote>
            {condition.missingProfileFields.length > 0 && (
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                Profile fields needed: {condition.missingProfileFields.join(", ")}.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
