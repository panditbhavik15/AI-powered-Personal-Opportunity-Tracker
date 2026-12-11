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
  if (diffMs < 0) {
    return Math.floor(diffMs / MS_PER_DAY);
  }
  return Math.ceil(diffMs / MS_PER_DAY);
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
  if (diffMs <= CLOSING_SOON_DAYS * MS_PER_DAY) {
    return "CLOSING_SOON";
  }
  return null;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function formatDeadlineInTimezone(
  deadline: Date | null | undefined,
  timeZone: string,
): string {
  if (!deadline) {
    return "No deadline";
  }
  const safeTimeZone = isValidTimeZone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: safeTimeZone,
    dateStyle: "medium",
    timeStyle: "short",
    timeZoneName: "short",
  }).format(deadline);
}

function getZonedParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const lookup = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((p) => p.type === type)?.value;
    return Number(found ?? "0");
  };

  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
    hour: lookup("hour"),
    minute: lookup("minute"),
  };
}

/**
 * Converts a `YYYY-MM-DDTHH:mm` wall-clock string in `timeZone` to a UTC Date.
 * Falls back to `new Date(value)` for full ISO timestamps with offsets.
 */
export function zonedDateTimeLocalToUtc(value: string, timeZone: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const safeTz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  const wallMs = Date.UTC(year, month - 1, day, hour, minute);
  const firstGuess = new Date(wallMs);
  const p1 = getZonedParts(firstGuess, safeTz);
  const offset1 = Date.UTC(p1.year, p1.month - 1, p1.day, p1.hour, p1.minute) - wallMs;

  const adjusted = new Date(wallMs - offset1);
  const p2 = getZonedParts(adjusted, safeTz);
  const offset2 = Date.UTC(p2.year, p2.month - 1, p2.day, p2.hour, p2.minute) - (wallMs - offset1);
  return new Date(wallMs - offset2);
}

/**
 * Formats a UTC Date into `YYYY-MM-DDTHH:mm` in `timeZone` for `<input type="datetime-local">`.
 */
export function utcToZonedDateTimeLocal(
  date: Date | null | undefined,
  timeZone: string,
): string {
  if (!date) {
    return "";
  }
  const safeTz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const p = getZonedParts(date, safeTz);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
