// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { BatchImportForm } from "@/components/batch-import-form";
import { AI_PRIVACY_NOTE, isAiExtractionEnabled } from "@/lib/ai/import-review";

export default function BatchImportPage() {
  const aiEnabled = isAiExtractionEnabled();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Batch Import
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Paste up to five links. They are processed one by one and placed in a
            review queue; nothing is saved until you confirm each opportunity.
          </p>
        </div>
        <Link
          href="/opportunities"
          className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
        >
          Back to opportunities
        </Link>
      </div>

      {aiEnabled ? (
        <div
          role="note"
          className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100"
        >
          AI extraction is enabled. {AI_PRIVACY_NOTE} Each link is sent to the
          model only when you submit this form, and each linked page must pass the
          same fetch checks as single import.
        </div>
      ) : (
        <div
          role="note"
          className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100"
        >
          AI extraction is not enabled in this build. You can still queue links
          here and open each one in the manual review form.
        </div>
      )}

      <BatchImportForm />
    </div>
  );
}
