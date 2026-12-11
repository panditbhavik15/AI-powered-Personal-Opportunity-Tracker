"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useEffect, useState } from "react";
import { formatDeadlineInTimezone } from "@/lib/deadline";

export function LocalizedDate({
  dateIso,
  timeZone,
  fallback,
}: {
  dateIso: string;
  timeZone: string;
  fallback?: string;
}) {
  const [formatted, setFormatted] = useState<string>(
    () => fallback ?? formatDeadlineInTimezone(new Date(dateIso), timeZone),
  );

  useEffect(() => {
    const date = new Date(dateIso);
    if (Number.isNaN(date.getTime())) {
      return;
    }
    setFormatted(formatDeadlineInTimezone(date, timeZone, undefined, false));
  }, [dateIso, timeZone]);

  return <time dateTime={dateIso}>{formatted}</time>;
}
