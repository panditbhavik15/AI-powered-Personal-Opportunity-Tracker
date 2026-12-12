// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const CLOSING_SOON_DAYS = 7;

export type DeadlineBadgeKind = "CLOSING_SOON" | "EXPIRED";

const EXPIRED_ELIGIBLE_STATUSES = new Set<string>(["DISCOVERED", "SAVING"]);

/**
 * Computes whole days remaining until `deadline` relative to `now`.
 * Positive/zero means not yet passed; negative means past deadline.
 */
export function getDaysRemaining(deadline: Date | string, now: Date = new Date()): number {
  const target = typeof deadline === "string" ? new Date(deadline) : deadline;
  const diffMs = target.getTime() - now.getTime();
  return diffMs < 0 ? Math.floor(diffMs / MS_PER_DAY) : Math.ceil(diffMs / MS_PER_DAY);
}

/**
 * Returns "CLOSING_SOON" when deadline is within 7 days,
 * "EXPIRED" when past and status is DISCOVERED or SAVING, otherwise null.
 */
export function getDeadlineBadge(
  deadline: Date | string | null | undefined,
  status: string,
  now: Date = new Date(),
): DeadlineBadgeKind | null {
  if (!deadline) {
    return null;
  }
  const target = typeof deadline === "string" ? new Date(deadline) : deadline;
  const diffMs = target.getTime() - now.getTime();
  if (Number.isNaN(diffMs)) {
    return null;
  }
  if (diffMs < 0) {
    return EXPIRED_ELIGIBLE_STATUSES.has(status) ? "EXPIRED" : null;
  }
  return diffMs <= CLOSING_SOON_DAYS * MS_PER_DAY ? "CLOSING_SOON" : null;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns the short time-zone label for `date` in `timeZone`
 * (for example "IST" or "GMT+5:30"), or "" when no label is available.
 *
 * `timeZoneName` must be read on its own. It cannot be combined with
 * `dateStyle` or `timeStyle` in the same `Intl.DateTimeFormat`.
 */
function getTimeZoneLabel(date: Date, timeZone: string, locale: string | undefined): string {
  try {
    const part = new Intl.DateTimeFormat(locale, {
      timeZone,
      timeZoneName: "short",
    })
      .formatToParts(date)
      .find((entry) => entry.type === "timeZoneName");
    return part?.value ?? "";
  } catch {
    return "";
  }
}

/**
 * Formats a deadline in its stored time zone, for example
 * "20 Dec 2026, 11:59 pm IST".
 *
 * `dateStyle`/`timeStyle` and `timeZoneName` are separate options here on
 * purpose: `Intl.DateTimeFormat` throws `TypeError: Invalid option : option`
 * when they are passed together, which broke KI-1 and KI-2.
 */
export function formatDeadlineInTimezone(
  deadline: Date | null | undefined,
  timeZone: string,
  locale: string | undefined = "en-IN",
  includeZoneName = true,
): string {
  if (!deadline || Number.isNaN(deadline.getTime())) {
    return "No deadline";
  }
  const safeTimeZone = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const formatted = new Intl.DateTimeFormat(locale, {
    timeZone: safeTimeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(deadline);

  if (!includeZoneName) {
    return formatted;
  }

  const zoneLabel = getTimeZoneLabel(deadline, safeTimeZone, locale);
  return zoneLabel ? `${formatted} ${zoneLabel}` : formatted;
}

/**
 * Formats a UTC Date into `YYYY-MM-DDTHH:mm` in `timeZone` using standard `sv-SE` ISO layout.
 */
export function utcToZonedDateTimeLocal(
  date: Date | null | undefined,
  timeZone: string,
): string {
  if (!date) {
    return "";
  }
  const safeTimeZone = isValidTimeZone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: safeTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(date)
    .replace(" ", "T");
}

/**
 * Converts a `YYYY-MM-DDTHH:mm` wall-clock string in `timeZone` to a UTC Date.
 */
export function zonedDateTimeLocalToUtc(value: string, timeZone: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const safeTz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const wallMs = Date.parse(`${trimmed}:00Z`);
  const wallInZoneMs = (utcMs: number): number =>
    Date.parse(`${utcToZonedDateTimeLocal(new Date(utcMs), safeTz)}:00Z`);

  const offset1 = wallInZoneMs(wallMs) - wallMs;
  const offset2 = wallInZoneMs(wallMs - offset1) - (wallMs - offset1);
  return new Date(wallMs - offset2);
}
