"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { updateApplicationStageQuickAction } from "@/lib/actions/application";
import {
  APPLICATION_STAGE_LABELS,
  APPLICATION_STAGES,
  isApplicationStage,
  type ApplicationStageValue,
} from "@/lib/applications";

export function ApplicationStageSelect({
  id,
  currentStage,
  labelId,
}: {
  id: string;
  currentStage: string;
  labelId?: string;
}) {
  const router = useRouter();
  const initial: ApplicationStageValue = isApplicationStage(currentStage)
    ? currentStage
    : "SAVED";
  const [stage, setStage] = useState<ApplicationStageValue>(initial);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (isApplicationStage(currentStage)) setStage(currentStage);
  }, [currentStage]);

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value as ApplicationStageValue;
    const previous = stage;
    setStage(next);
    setError(null);
    startTransition(async () => {
      const result = await updateApplicationStageQuickAction(id, next);
      if (!result.ok) {
        setStage(previous);
        setError(result.error ?? "Update failed.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <select
        aria-label={labelId ? undefined : "Application stage"}
        aria-labelledby={labelId}
        value={stage}
        onChange={handleChange}
        disabled={isPending}
        className="rounded-md border border-base-300 bg-white px-2.5 py-1.5 text-sm text-base-900 disabled:opacity-60 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
      >
        {APPLICATION_STAGES.map((value) => (
          <option key={value} value={value}>
            {APPLICATION_STAGE_LABELS[value]}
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
