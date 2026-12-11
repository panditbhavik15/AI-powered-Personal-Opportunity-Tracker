// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading content...</span>
      <div className="h-8 w-56 animate-pulse rounded-md bg-base-200 dark:bg-base-800" />
      <div className="space-y-3 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-12 animate-pulse rounded-md bg-base-100 dark:bg-base-800"
          />
        ))}
      </div>
    </div>
  );
}
