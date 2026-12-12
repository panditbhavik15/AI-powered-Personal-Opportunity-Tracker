import { describe, expect, it } from "vitest";
import {
  formatDeadlineInTimezone,
  getDaysRemaining,
  getDeadlineBadge,
  utcToZonedDateTimeLocal,
  zonedDateTimeLocalToUtc,
} from "@/lib/deadline";

const normalizeSpaces = (value: string): string => value.replace(/[\u202f\u00a0]/g, " ");

describe("getDaysRemaining", () => {
  const now = new Date("2026-12-11T12:00:00.000Z");

  it("returns positive days for future deadlines", () => {
    expect(getDaysRemaining(new Date("2026-12-18T12:00:00.000Z"), now)).toBe(7);
    expect(getDaysRemaining(new Date("2026-12-11T18:00:00.000Z"), now)).toBe(1);
    expect(getDaysRemaining(new Date("2026-12-11T12:00:00.000Z"), now)).toBe(0);
  });

  it("returns negative days for past deadlines without -0", () => {
    expect(getDaysRemaining(new Date("2026-12-11T10:00:00.000Z"), now)).toBe(-1);
    expect(getDaysRemaining(new Date("2026-12-09T12:00:00.000Z"), now)).toBe(-2);
  });
});

describe("getDeadlineBadge", () => {
  const now = new Date("2026-12-11T12:00:00.000Z");

  it("returns null (neither) when deadline is missing or invalid", () => {
    expect(getDeadlineBadge(null, "DISCOVERED", now)).toBeNull();
    expect(getDeadlineBadge(undefined, "SAVING", now)).toBeNull();
    expect(getDeadlineBadge("not-a-date", "DISCOVERED", now)).toBeNull();
  });

  it("returns CLOSING_SOON when deadline is today or within 7 days", () => {
    expect(
      getDeadlineBadge(new Date("2026-12-11T12:00:00.000Z"), "DISCOVERED", now),
    ).toBe("CLOSING_SOON");
    expect(
      getDeadlineBadge(new Date("2026-12-18T12:00:00.000Z"), "DISCOVERED", now),
    ).toBe("CLOSING_SOON");
    expect(
      getDeadlineBadge("2026-12-12T00:00:00.000Z", "APPLIED", now),
    ).toBe("CLOSING_SOON");
  });

  it("returns null (neither) when deadline is more than 7 days away", () => {
    expect(
      getDeadlineBadge(new Date("2026-12-18T12:00:01.000Z"), "DISCOVERED", now),
    ).toBeNull();
    expect(
      getDeadlineBadge(new Date("2026-12-19T12:00:00.000Z"), "SAVING", now),
    ).toBeNull();
  });

  it("returns EXPIRED when past and status is DISCOVERED or SAVING", () => {
    const past = new Date("2026-12-10T12:00:00.000Z");
    expect(getDeadlineBadge(past, "DISCOVERED", now)).toBe("EXPIRED");
    expect(getDeadlineBadge(past, "SAVING", now)).toBe("EXPIRED");
  });

  it("returns null (neither) when past and status is APPLIED or later", () => {
    const past = new Date("2026-12-10T12:00:00.000Z");
    expect(getDeadlineBadge(past, "APPLIED", now)).toBeNull();
    expect(getDeadlineBadge(past, "INTERVIEWING", now)).toBeNull();
    expect(getDeadlineBadge(past, "OFFER", now)).toBeNull();
    expect(getDeadlineBadge(past, "REJECTED", now)).toBeNull();
    expect(getDeadlineBadge(past, "CLOSED", now)).toBeNull();
  });
});

describe("formatDeadlineInTimezone", () => {
  const deadline = new Date("2026-12-20T18:29:00.000Z");

  // KI-1 / KI-2 regression: dateStyle + timeStyle + timeZoneName in one
  // Intl.DateTimeFormat call throws "TypeError: Invalid option : option".
  it("does not throw with the default includeZoneName option", () => {
    expect(() => formatDeadlineInTimezone(deadline, "Asia/Kolkata")).not.toThrow();
    expect(() =>
      formatDeadlineInTimezone(deadline, "Asia/Kolkata", "en-IN", true),
    ).not.toThrow();
  });

  it("formats the date, the time and a zone label by default", () => {
    const formatted = formatDeadlineInTimezone(deadline, "Asia/Kolkata");
    expect(formatted).toContain("20");
    expect(formatted).toContain("Dec");
    expect(formatted).toContain("2026");
    expect(formatted).toMatch(/11:59/);
    expect(formatted.length).toBeGreaterThan(
      formatDeadlineInTimezone(deadline, "Asia/Kolkata", "en-IN", false).length,
    );
  });

  it("omits the zone label when includeZoneName is false", () => {
    expect(
      normalizeSpaces(formatDeadlineInTimezone(deadline, "UTC", "en-US", false)),
    ).toBe("Dec 20, 2026, 6:29 PM");
  });

  it("keeps the same date and time with and without the zone label", () => {
    const withZone = normalizeSpaces(
      formatDeadlineInTimezone(deadline, "UTC", "en-US", true),
    );
    const withoutZone = normalizeSpaces(
      formatDeadlineInTimezone(deadline, "UTC", "en-US", false),
    );
    expect(withZone.startsWith(withoutZone)).toBe(true);
    expect(withZone).not.toBe(withoutZone);
  });

  it("falls back to UTC when the time zone is not valid", () => {
    expect(
      normalizeSpaces(formatDeadlineInTimezone(deadline, "Not/AZone", "en-US", false)),
    ).toBe(
      normalizeSpaces(formatDeadlineInTimezone(deadline, "UTC", "en-US", false)),
    );
  });

  it("returns No deadline for missing or invalid values", () => {
    expect(formatDeadlineInTimezone(null, "UTC")).toBe("No deadline");
    expect(formatDeadlineInTimezone(undefined, "UTC")).toBe("No deadline");
    expect(formatDeadlineInTimezone(new Date("not-a-date"), "UTC")).toBe("No deadline");
  });
});

describe("timezone datetime-local conversion", () => {
  it("converts Asia/Kolkata wall-clock time to UTC and back", () => {
    const utc = zonedDateTimeLocalToUtc("2026-12-20T23:59", "Asia/Kolkata");
    expect(utc?.toISOString()).toBe("2026-12-20T18:29:00.000Z");
    expect(utcToZonedDateTimeLocal(utc, "Asia/Kolkata")).toBe("2026-12-20T23:59");
  });
});
