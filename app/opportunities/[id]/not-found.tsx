// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";

export default function OpportunityNotFound() {
  return (
    <section className="rounded-xl border border-base-200 bg-white p-8 text-center dark:border-base-800 dark:bg-base-900">
      <h1 className="text-xl font-semibold text-base-900 dark:text-base-100">
        Opportunity not found
      </h1>
      <p className="mt-2 text-sm text-base-600 dark:text-base-300">
        This opportunity may have been deleted or the link is incorrect.
      </p>
      <div className="mt-4 flex justify-center gap-3">
        <Link
          href="/opportunities"
          className="rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700"
        >
          View all opportunities
        </Link>
        <Link
          href="/opportunities/new"
          className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
        >
          Add new
        </Link>
      </div>
    </section>
  );
}
