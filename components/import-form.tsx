"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { OpportunityForm } from "@/components/opportunity-form";
import { SubmitButton } from "@/components/submit-button";
import { createOpportunityAction } from "@/lib/actions/opportunity";
import {
  startImportAction,
  type ImportDraftState,
  type ImportDraftValues,
} from "@/lib/actions/import";
import { AI_PRIVACY_NOTE, type FieldReviewMap } from "@/lib/ai/import-review";
import { isSafeHttpUrl } from "@/lib/validators/opportunity";

function ImportDraftForm({
  values,
  fieldReviews,
}: {
  values: ImportDraftValues;
  fieldReviews?: FieldReviewMap;
}) {
  return (
    <OpportunityForm
      action={createOpportunityAction}
      submitLabel="Create Opportunity"
      cancelHref="/opportunities/import"
      initialValues={values}
      fieldReviews={fieldReviews}
    />
  );
}

export function ImportForm() {
  const [state, formAction] = useActionState(startImportAction, {});
  const [prefillUrl, setPrefillUrl] = useState("");

  // Prefill from the bookmarklet link: /opportunities/import?url=...
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("url") ?? "";
    const url = raw.trim();
    if (url && isSafeHttpUrl(url)) {
      setPrefillUrl(url);
    }
  }, []);

  if (state.duplicateId) {
    return (
      <div
        role="status"
        className="space-y-3 rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100"
      >
        <p>This link is already in your tracker.</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href={`/opportunities/${state.duplicateId}`}
            className="font-medium text-accent-700 underline hover:no-underline dark:text-accent-300"
          >
            Open the existing opportunity
          </Link>
          <Link
            href="/opportunities/import"
            className="font-medium text-accent-700 underline hover:no-underline dark:text-accent-300"
          >
            Start over
          </Link>
        </div>
      </div>
    );
  }

  if (state.values && !state.error) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100"
        >
          Review the pre-filled fields below. Nothing is saved until you submit.
        </div>
        {state.notice && (
          <p
            role="note"
            className="rounded-md border border-base-200 bg-base-50 px-3 py-2 text-xs text-base-600 dark:border-base-800 dark:bg-base-950 dark:text-base-300"
          >
            {state.notice}
          </p>
        )}
        {state.fallbackReason && (
          <div
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-100"
          >
            AI extraction did not finish: {state.fallbackReason} Fill in the manual form
            instead.
          </div>
        )}
        {state.review && (
          <div className="space-y-1 text-xs text-base-600 dark:text-base-300">
            <p>
              Filled by <span className="font-medium">{state.review.modelName}</span>.{" "}
              {AI_PRIVACY_NOTE}
            </p>
            <p>
              Each field shows a status (Extracted, No value found, or Needs check) and a
              model confidence level (High, Medium, or Low). Check every quote against the
              source before you save.
            </p>
          </div>
        )}
        <ImportDraftForm
          values={state.values}
          fieldReviews={state.review?.fields}
        />
        <p className="text-xs text-base-600 dark:text-base-300">
          <Link
            href="/opportunities/import"
            className="font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            Start over
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-base-200 bg-white p-6 dark:border-base-800 dark:bg-base-900"
    >
      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          {state.error}
        </div>
      )}

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Source Details
        </legend>
        <p className="text-xs text-base-600 dark:text-base-300">
          Fields marked with{" "}
          <span className="font-semibold text-red-600 dark:text-red-400">*</span>{" "}
          are required in the final save step. Provide at least a URL or raw text below.
        </p>

        <div>
          <label
            htmlFor="import-sourceUrl"
            className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
          >
            Source URL
          </label>
          <input
            key={prefillUrl}
            id="import-sourceUrl"
            name="sourceUrl"
            type="url"
            placeholder="https://example.com/careers/software-intern"
            defaultValue={state.values?.sourceUrl ?? prefillUrl}
            aria-invalid={Boolean(state.fieldErrors?.sourceUrl)}
            aria-describedby={
              state.fieldErrors?.sourceUrl ? "import-sourceUrl-error" : undefined
            }
            className="w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 placeholder:text-base-400 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
          />
          {state.fieldErrors?.sourceUrl && (
            <p
              id="import-sourceUrl-error"
              role="alert"
              className="mt-1 text-xs text-red-700 dark:text-red-300"
            >
              {state.fieldErrors.sourceUrl}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="import-sourceText"
            className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
          >
            Raw Posting Text
          </label>
          <textarea
            id="import-sourceText"
            name="sourceText"
            rows={6}
            placeholder="Paste the job description, hackathon rules, deadline, or eligibility details..."
            defaultValue={state.values?.sourceText ?? ""}
            aria-invalid={Boolean(state.fieldErrors?.sourceText)}
            aria-describedby={
              state.fieldErrors?.sourceText ? "import-sourceText-error" : undefined
            }
            className="w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 placeholder:text-base-400 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
          />
          {state.fieldErrors?.sourceText && (
            <p
              id="import-sourceText-error"
              role="alert"
              className="mt-1 text-xs text-red-700 dark:text-red-300"
            >
              {state.fieldErrors.sourceText}
            </p>
          )}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-base-200 pt-4 dark:border-base-800">
        <Link
          href="/opportunities/new"
          className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
        >
          Skip to blank form
        </Link>
        <SubmitButton label="Continue to review form" pendingLabel="Opening..." />
      </div>
    </form>
  );
}
