"use client";

import { useEffect, useState } from "react";
import { formatDeadlineInTimezone, isValidTimeZone } from "@/lib/deadline";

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
    const safeTz = isValidTimeZone(timeZone) ? timeZone : "UTC";
    setFormatted(
      new Intl.DateTimeFormat(undefined, {
        timeZone: safeTz,
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date),
    );
  }, [dateIso, timeZone]);

  return <time dateTime={dateIso}>{formatted}</time>;
}
