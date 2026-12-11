"use client";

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
}: {
  id: string;
  currentStatus: OpportunityStatusValue;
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
        aria-label="Opportunity status"
        value={status}
        onChange={handleChange}
        disabled={isPending}
        className="rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-sm text-neutral-900 disabled:opacity-60"
      >
        {STATUS_VALUES.map((value) => (
          <option key={value} value={value}>
            {STATUS_LABELS[value]}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
