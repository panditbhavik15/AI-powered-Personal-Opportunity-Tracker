"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { ErrorFallback } from "@/components/error-fallback";

export default function OpportunityDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Could not load opportunity details"
      error={error}
      reset={reset}
    />
  );
}
