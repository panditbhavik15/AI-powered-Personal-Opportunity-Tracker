"use client";

import { ErrorFallback } from "@/components/error-fallback";

export default function OpportunitiesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Could not load opportunities"
      error={error}
      reset={reset}
    />
  );
}
