// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { OpportunityForm } from "@/components/opportunity-form";
import { createOpportunityAction } from "@/lib/actions/opportunity";

export default async function NewOpportunityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const sourceUrl = typeof params.sourceUrl === "string" ? params.sourceUrl : "";
  const sourceText = typeof params.sourceText === "string" ? params.sourceText : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Add Opportunity
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Save an internship, job, hackathon, or competition to track.
          </p>
        </div>
        <Link
          href="/opportunities"
          className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
        >
          Back to list
        </Link>
      </div>

      <OpportunityForm
        action={createOpportunityAction}
        submitLabel="Create Opportunity"
        cancelHref="/opportunities"
        initialValues={{
          sourceUrl,
          sourceText,
        }}
      />
    </div>
  );
}
