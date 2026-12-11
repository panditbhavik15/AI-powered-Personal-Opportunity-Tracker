"use client";

import { ErrorFallback } from "@/components/error-fallback";

export default function OpportunitiesError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorFallback title="Could not load opportunities" reset={reset} />;
}
