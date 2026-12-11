"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useFormStatus } from "react-dom";

export function SubmitButton({
  label,
  pendingLabel = "Saving...",
}: {
  label: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-accent-600 dark:hover:bg-accent-500"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
