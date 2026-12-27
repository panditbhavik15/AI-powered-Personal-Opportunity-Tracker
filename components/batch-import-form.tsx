"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useActionState, useState } from "react";
import { OpportunityForm } from "@/components/opportunity-form";
import { SubmitButton } from "@/components/submit-button";
import { createOpportunityAction } from "@/lib/actions/opportunity";
import {
  batchImportAction,
  type BatchImportItem,
  type BatchImportState,
} from "@/lib/actions/batch-import";
import { AI_PRIVACY_NOTE } from "@/lib/ai/import-review";
import { MAX_BATCH_IMPORT_URLS } from "@/lib/ai/batch-import";

const STATUS_LABEL: Record<BatchImportItem["status"], string> = {
  ready: "Ready to review",
  manual: "Needs manual review",
  duplicate: "Duplicate",
  invalid: "Invalid link",
};

const STATUS_TONE: Record<BatchImportItem["status"], string> = {
  ready:
    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  manual:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  duplicate:
    "border-base-300 bg-base-50 text-base-700 dark:border-base-700 dark:bg-base-950 dark:text-base-300",
  invalid:
    "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
};

function isReviewable(item: BatchImportItem): boolean {
  return item.status === "ready" || item.status === "manual";
}

function itemLabel(item: BatchImportItem): string {
  if (item.status === "ready" && item.values?.title) {
    const org = item.values.organization ? ` — ${item.values.organization}` : "";
    return `${item.values.title}${org}`;
  }
  return item.url;
}

export function BatchImportForm() {
  const [state, formAction] = useActionState<BatchImportState, FormData>(
    batchImportAction,
    {},
  );
  const [selected, setSelected] = useState<number | null>(null);

  if (!state.items) {
    return (
      <form
        action={formAction}
        className="space-y-5 rounded-xl border border-base-200 bg-white p-6 dark:border-base-800 dark:bg-base-900"
      >
        {state.error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
          >
            {state.error}
          </div>
        )}
        <div>
          <label
            htmlFor="batch-urls"
            className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
          >
            Posting links (one per line, up to {MAX_BATCH_IMPORT_URLS})
          </label>
          <textarea
            id="batch-urls"
            name="urls"
            rows={6}
            placeholder={"https://example.com/careers/software-intern\nhttps://example.com/hackathons/spring"}
            aria-describedby="batch-urls-help"
            className="w-full rounded-md border border-base-300 bg-white px-3 py-2 font-mono text-xs text-base-900 placeholder:text-base-400 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
          />
          <p id="batch-urls-help" className="mt-1.5 text-xs text-base-600 dark:text-base-300">
            Links are processed one at a time in order. Nothing is saved automatically:
            each ready link opens in the review form and waits for your confirmation.
            Each link counts toward the AI import rate limit.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 pt-4 dark:border-base-800">
          <Link
            href="/opportunities/import"
            className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            ← Single link import
          </Link>
          <SubmitButton label="Process links" pendingLabel="Processing links..." />
        </div>
      </form>
    );
  }

  const items = state.items;
  const firstReviewable = items.findIndex(isReviewable);
  const selectedIndex =
    selected !== null && selected < items.length ? selected : firstReviewable;
  const activeItem = selectedIndex >= 0 ? items[selectedIndex] : null;

  return (
    <div className="space-y-5">
      {state.notice && (
        <p
          role="note"
          className="rounded-md border border-base-200 bg-base-50 px-3 py-2 text-xs text-base-600 dark:border-base-800 dark:bg-base-950 dark:text-base-300"
        >
          {state.notice}
        </p>
      )}

      <section
        aria-labelledby="batch-queue-heading"
        className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="batch-queue-heading"
            className="text-base font-semibold text-base-900 dark:text-base-100"
          >
            Review Queue ({items.length})
          </h2>
          <Link
            href="/opportunities/import/batch"
            className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            Start over
          </Link>
        </div>
        <p className="mt-1 text-xs text-base-600 dark:text-base-300">
          Pick an item to review. Only the item open in the form can be saved, and
          only when you submit it.
        </p>
        <ol className="mt-3 space-y-2">
          {items.map((item, index) => {
            const isActive = index === selectedIndex;
            const reviewable = isReviewable(item);
            return (
              <li key={`${item.url}-${index}`}>
                <button
                  type="button"
                  onClick={() => setSelected(index)}
                  disabled={!reviewable}
                  aria-pressed={isActive}
                  className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${
                    isActive
                      ? "border-accent-400 ring-1 ring-accent-300 dark:border-accent-500 dark:ring-accent-700"
                      : "border-base-200 hover:border-base-300 dark:border-base-800 dark:hover:border-base-700"
                  } ${reviewable ? "" : "cursor-default opacity-90"}`}
                >
                  <span className="min-w-0 flex-1 break-all font-medium text-base-900 dark:text-base-100">
                    {index + 1}. {itemLabel(item)}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_TONE[item.status]}`}
                  >
                    {STATUS_LABEL[item.status]}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {activeItem && activeItem.status === "ready" && activeItem.values && (
        <section
          aria-labelledby="batch-review-heading"
          className="space-y-4 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
        >
          <div>
            <h2
              id="batch-review-heading"
              className="text-base font-semibold text-base-900 dark:text-base-100"
            >
              Review and save: {itemLabel(activeItem)}
            </h2>
            <p className="mt-1 text-xs text-base-600 dark:text-base-300">
              {activeItem.url}
            </p>
          </div>
          <div className="space-y-1 text-xs text-base-600 dark:text-base-300">
            <p>
              Filled by{" "}
              <span className="font-medium">{activeItem.review?.modelName}</span>.{" "}
              {AI_PRIVACY_NOTE} Check every extracted field before you save.
            </p>
          </div>
          <OpportunityForm
            action={createOpportunityAction}
            submitLabel="Create Opportunity"
            cancelHref="/opportunities/import/batch"
            initialValues={activeItem.values}
            fieldReviews={activeItem.review?.fields}
          />
        </section>
      )}

      {activeItem && activeItem.status === "manual" && activeItem.values && (
        <section
          aria-labelledby="batch-manual-heading"
          className="space-y-4 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
        >
          <div>
            <h2
              id="batch-manual-heading"
              className="text-base font-semibold text-base-900 dark:text-base-100"
            >
              Manual review: {activeItem.url}
            </h2>
          </div>
          {activeItem.fallbackReason && (
            <div
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-100"
            >
              AI extraction did not finish: {activeItem.fallbackReason} Fill in
              the manual form below.
            </div>
          )}
          <OpportunityForm
            action={createOpportunityAction}
            submitLabel="Create Opportunity"
            cancelHref="/opportunities/import/batch"
            initialValues={activeItem.values}
          />
        </section>
      )}

      {!activeItem && (
        <p className="rounded-lg border border-base-200 bg-base-50 px-4 py-3 text-sm text-base-700 dark:border-base-800 dark:bg-base-950 dark:text-base-300">
          No links in this batch can be opened for review. Fix invalid links or
          create one manually.
        </p>
      )}

      {items.some((item) => item.status === "duplicate") && (
        <div className="space-y-1 rounded-lg border border-base-200 p-4 text-xs text-base-600 dark:border-base-800 dark:text-base-300">
          <p className="font-medium text-base-800 dark:text-base-200">
            Duplicate links were skipped
          </p>
          {items.map((item, index) =>
            item.status === "duplicate" ? (
              <p key={`dup-${index}`}>
                {index + 1}. {item.url}:{" "}
                {item.duplicateId ? (
                  <Link
                    href={`/opportunities/${item.duplicateId}`}
                    className="font-medium text-accent-600 underline hover:no-underline dark:text-accent-400"
                  >
                    Open the existing opportunity
                  </Link>
                ) : (
                  item.error ?? "Duplicate link."
                )}
              </p>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
