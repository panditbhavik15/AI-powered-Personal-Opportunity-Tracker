"use client";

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
