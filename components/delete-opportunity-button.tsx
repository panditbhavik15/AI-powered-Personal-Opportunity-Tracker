"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useState, useTransition } from "react";
import { deleteOpportunityAction } from "@/lib/actions/opportunity";

export function DeleteOpportunityButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteOpportunityAction(id);
      if (!result.ok) {
        setError(result.error);
        setConfirming(false);
      }
    });
  }

  if (!confirming) {
    return (
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="w-full rounded-md border border-red-300 bg-white px-3.5 py-2 text-sm font-medium text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-base-950 dark:text-red-200 dark:hover:bg-red-950/60"
        >
          Delete opportunity
        </button>
        {error && (
          <span role="alert" className="text-xs text-red-700 dark:text-red-300">
            {error}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/50">
      <p className="text-xs font-medium text-red-900 dark:text-red-200">
        Permanently delete this opportunity?
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleDelete}
          disabled={isPending}
          className="rounded-md bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60"
        >
          {isPending ? "Deleting..." : "Confirm delete"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={isPending}
          className="rounded-md border border-base-300 bg-white px-3 py-1.5 text-sm font-medium text-base-800 hover:bg-base-100 disabled:opacity-60 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
