// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";

export default function NotFoundPage() {
  return (
    <section className="rounded-xl border border-base-200 bg-white p-8 text-center dark:border-base-800 dark:bg-base-900">
      <h1 className="text-xl font-semibold text-base-900 dark:text-base-100">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-base-600 dark:text-base-300">
        The page you requested does not exist.
      </p>
      <Link
        href="/"
        className="mt-4 inline-block rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700"
      >
        Go to Dashboard
      </Link>
    </section>
  );
}
