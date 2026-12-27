// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import type {
  ComponentState,
  RecommendationResult,
} from "@/lib/recommendation";

const STATE_LABEL: Record<ComponentState, string> = {
  strong: "Strong",
  partial: "Partial",
  weak: "Weak",
  unknown: "No data",
};

const STATE_TONE: Record<ComponentState, string> = {
  strong:
    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  partial:
    "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200",
  weak:
    "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-200",
  unknown:
    "border-base-200 bg-base-50 text-base-600 dark:border-base-700 dark:bg-base-950 dark:text-base-300",
};

export function RecommendationPanel({
  result,
  heading = "Why This Is Recommended",
}: {
  result: RecommendationResult | null;
  heading?: string;
}) {
  return (
    <section
      aria-labelledby="recommendation-heading"
      className="space-y-4 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="recommendation-heading"
          className="text-base font-semibold text-base-900 dark:text-base-100"
        >
          {heading}
        </h2>
        {result && (
          <span className="text-xs text-base-500 dark:text-base-400">
            Deterministic score from saved fields
          </span>
        )}
      </div>

      {!result ? (
        <p className="text-sm text-base-700 dark:text-base-300">
          Add your profile to see a transparent match score and reasons.{" "}
          <Link
            href="/profile"
            className="font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            Set up profile
          </Link>{" "}
          or{" "}
          <Link
            href="/resume"
            className="font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            import a resume PDF
          </Link>
          .
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-semibold text-accent-700 dark:text-accent-300">
              {result.score}
            </span>
            <span className="text-sm text-base-600 dark:text-base-300">/ 100</span>
            <span className="text-xs text-base-500 dark:text-base-400">
              {result.earnedPoints} of {result.availablePoints} available points
              ({result.dataCompleteness}% of factors have data)
            </span>
          </div>
          <p className="text-xs text-base-600 dark:text-base-300">
            The score is the earned points divided by the factors that have data.
            Each factor has a fixed maximum and an explanation below.
          </p>

          <div>
            <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
              Score breakdown
            </h3>
            <ul className="mt-2 space-y-2">
              {result.components.map((component) => (
                <li
                  key={component.key}
                  className="rounded-lg border border-base-200 p-3 dark:border-base-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-base-900 dark:text-base-100">
                      {component.label}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-base-600 dark:text-base-300">
                      {component.earnedPoints}/{component.maxPoints} pts
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATE_TONE[component.status]}`}
                      >
                        {STATE_LABEL[component.status]}
                      </span>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-base-700 dark:text-base-300">
                    {component.explanation}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
              Why recommended
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-base-700 dark:text-base-300">
              {result.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
              Missing qualifications or checks
            </h3>
            {result.missingQualifications.length === 0 ? (
              <p className="mt-1 text-sm text-base-600 dark:text-base-300">
                No missing qualifications were detected from the saved fields.
                Always confirm details on the source page.
              </p>
            ) : (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800 dark:text-amber-200">
                {result.missingQualifications.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
