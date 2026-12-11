"use client";

import { ErrorFallback } from "@/components/error-fallback";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorFallback title="Could not load dashboard" reset={reset} />;
}
