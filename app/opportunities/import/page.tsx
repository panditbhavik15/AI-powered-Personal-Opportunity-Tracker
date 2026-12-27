// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { Bookmarklet } from "@/components/bookmarklet";
import { ImportForm } from "@/components/import-form";
import { AI_PRIVACY_NOTE, isAiExtractionEnabled } from "@/lib/ai/import-review";

export default function ImportOpportunityPage() {
  const aiEnabled = isAiExtractionEnabled();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Import Opportunity
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Paste a posting link or raw description to pre-fill the opportunity review form.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/opportunities/import/batch"
            className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            Batch import (up to 5 links)
          </Link>
          <Link
            href="/opportunities"
            className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            Back to opportunities
          </Link>
        </div>
      </div>

      {aiEnabled ? (
        <div
          role="note"
          className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100"
        >
          AI extraction is enabled. {AI_PRIVACY_NOTE} You must review and submit the form
          before anything is saved.
        </div>
      ) : (
        <div
          role="note"
          className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100"
        >
          AI extraction is not enabled yet in this build. Paste your link or posting text
          below to carry it directly into the manual review form.
        </div>
      )}

      <ImportForm />

      <Bookmarklet />
    </div>
  );
}
