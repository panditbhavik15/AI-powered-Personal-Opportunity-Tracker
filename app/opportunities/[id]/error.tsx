"use client";

import { ErrorFallback } from "@/components/error-fallback";

export default function OpportunityDetailError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return <ErrorFallback title="Could not load opportunity details" reset={reset} />;
}
