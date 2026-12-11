"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";

export function ErrorFallback({
  title = "Something went wrong",
  message = "We couldn't load this page. Check your database connection and try again.",
  error,
  reset,
}: {
  title?: string;
  message?: string;
  error?: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    if (error && process.env.NODE_ENV === "development") {
      console.error(error);
    }
  }, [error]);

  function handleRetry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <section
      role="alert"
      className="rounded-xl border border-red-200 bg-white p-6 shadow-xs dark:border-red-900/60 dark:bg-base-900"
    >
      <h1 className="text-lg font-semibold text-base-900 dark:text-base-100">{title}</h1>
      <p className="mt-1 text-sm text-base-600 dark:text-base-300">{message}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleRetry}
          className="rounded-md bg-accent-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-500"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-md border border-base-300 bg-white px-3.5 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800"
        >
          Back to Dashboard
        </Link>
      </div>
    </section>
  );
}
