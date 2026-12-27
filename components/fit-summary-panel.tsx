"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import {
  generateFitSummaryAction,
  type FitSummaryActionState,
} from "@/lib/actions/fit-summary";

export interface InitialFitSummary {
  summary: string;
  model: string | null;
  generatedAt: string | null;
}

export function FitSummaryPanel({
  opportunityId,
  initialSummary,
  hasProfile,
  aiAvailable,
}: {
  opportunityId: string;
  initialSummary: InitialFitSummary | null;
  hasProfile: boolean;
  aiAvailable: boolean;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState<FitSummaryActionState, FormData>(
    generateFitSummaryAction,
    {},
  );

  useEffect(() => {
    if (state.summary && !state.cached) {
      router.refresh();
    }
  }, [state.summary, state.cached, router]);

  const summary = state.summary ?? initialSummary?.summary ?? null;
  const model = state.model ?? initialSummary?.model ?? null;

  return (
    <section
      aria-labelledby="fit-summary-heading"
      className="space-y-3 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
    >
      <h2
        id="fit-summary-heading"
        className="text-base font-semibold text-base-900 dark:text-base-100"
      >
        Why This Fits You <span className="font-normal text-base-500 dark:text-base-400">(AI)</span>
      </h2>

      {summary ? (
        <>
          <p className="whitespace-pre-wrap text-sm text-base-800 dark:text-base-200">
            {summary}
          </p>
          <p className="text-xs text-base-500 dark:text-base-400">
            AI-written from your saved profile and listing fields.
            {model ? ` Model: ${model}.` : ""} It does not replace the
            deterministic fit score above or the eligibility check. Cached until
            your profile or the listing changes.
          </p>
        </>
      ) : !hasProfile ? (
        <p className="text-sm text-base-600 dark:text-base-300">
          Add your profile to generate an AI-written fit summary.
        </p>
      ) : !aiAvailable ? (
        <p className="text-sm text-base-600 dark:text-base-300">
          AI fit summaries are off on this server. The deterministic fit score and
          recommendation above still work.
        </p>
      ) : (
        <>
          <p className="text-sm text-base-600 dark:text-base-300">
            Generate a short summary from your saved profile, this listing&apos;s
            saved fields, and the deterministic fit reasons. Nothing is sent to
            the model until you click the button.
          </p>
          <form action={formAction} className="space-y-2">
            <input type="hidden" name="opportunityId" value={opportunityId} />
            <SubmitButton label="Generate fit summary" pendingLabel="Writing summary..." />
          </form>
          {state.error && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              {state.error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
