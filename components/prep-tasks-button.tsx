"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { SubmitButton } from "@/components/submit-button";
import { addPrepTasksAction } from "@/lib/actions/application";

export function PrepTasksButton({ opportunityId }: { opportunityId: string }) {
  const router = useRouter();
  const [state, formAction] = useActionState(addPrepTasksAction, {});

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <form action={formAction} className="inline-flex flex-col items-end gap-1">
      <input type="hidden" name="opportunityId" value={opportunityId} />
      <SubmitButton
        label="Add checklist to application"
        pendingLabel="Adding tasks..."
      />
      {state.error && (
        <span role="alert" className="text-xs text-red-700 dark:text-red-300">
          {state.error}
        </span>
      )}
      {state.success && (
        <span role="status" className="text-xs text-emerald-700 dark:text-emerald-300">
          {state.success}
        </span>
      )}
    </form>
  );
}
