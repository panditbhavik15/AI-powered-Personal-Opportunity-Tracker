"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { updateOpportunityStatusAction } from "@/lib/actions/opportunity";
import {
  STATUS_LABELS,
  STATUS_VALUES,
  type OpportunityStatusValue,
} from "@/lib/validators/opportunity";

export function StatusSelect({
  id,
  currentStatus,
  labelId,
}: {
  id: string;
  currentStatus: OpportunityStatusValue;
  labelId?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<OpportunityStatusValue>(currentStatus);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setStatus(currentStatus);
  }, [currentStatus]);

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const nextStatus = event.target.value as OpportunityStatusValue;
    const previousStatus = status;
    setStatus(nextStatus);
    setError(null);

    startTransition(async () => {
      const result = await updateOpportunityStatusAction(id, nextStatus);
      if (!result.ok) {
        setStatus(previousStatus);
        setError(result.error ?? "Update failed");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <select
        aria-label={labelId ? undefined : "Opportunity status"}
        aria-labelledby={labelId}
        value={status}
        onChange={handleChange}
        disabled={isPending}
        className="rounded-md border border-base-300 bg-white px-2.5 py-1.5 text-sm text-base-900 disabled:opacity-60 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
      >
        {STATUS_VALUES.map((value) => (
          <option key={value} value={value}>
            {STATUS_LABELS[value]}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="text-xs text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
    </div>
  );
}
