// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { OpportunityStatus } from "@/lib/generated/prisma/enums";
import type { CategoryValue } from "@/lib/validators/opportunity";
import { CATEGORY_LABELS, STATUS_LABELS, isSafeHttpUrl } from "@/lib/validators/opportunity";

export interface IcsOpportunity {
  id: string;
  title: string;
  organization: string;
  category: CategoryValue;
  deadline: Date;
  deadlineTimezone?: string | null;
  location?: string | null;
  isRemote?: boolean;
  sourceUrl?: string | null;
  eligibility?: string | null;
  notes?: string | null;
  status?: OpportunityStatus;
}

/** Formats a Date as an iCalendar UTC timestamp, for example 20261220T182900Z. */
export function formatIcsDateTimeUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

/** Escapes text for an iCalendar text property (RFC 5545). */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/** Folds a content line at 75 characters (RFC 5545). */
function foldLine(line: string): string {
  if (line.length <= 75) {
    return line;
  }
  const parts: string[] = [line.slice(0, 75)];
  let rest = line.slice(75);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  return parts.join("\r\n");
}

const EVENT_DURATION_MS = 30 * 60 * 1000;

/** Builds a single-event .ics file for the opportunity deadline. */
export function buildDeadlineIcs(
  opportunity: IcsOpportunity,
  now: Date = new Date(),
): string {
  const start = opportunity.deadline;
  const end = new Date(start.getTime() + EVENT_DURATION_MS);
  const descriptionLines = [
    `${opportunity.organization} · ${CATEGORY_LABELS[opportunity.category]}`,
  ];
  if (opportunity.status) {
    descriptionLines.push(`Status: ${STATUS_LABELS[opportunity.status]}`);
  }
  if (opportunity.eligibility) {
    descriptionLines.push(`Eligibility: ${opportunity.eligibility}`);
  }
  if (opportunity.notes) {
    descriptionLines.push(`Notes: ${opportunity.notes}`);
  }
  if (opportunity.sourceUrl && isSafeHttpUrl(opportunity.sourceUrl)) {
    descriptionLines.push(`Link: ${opportunity.sourceUrl}`);
  }
  if (opportunity.deadlineTimezone) {
    descriptionLines.push(`Deadline timezone: ${opportunity.deadlineTimezone}`);
  }

  const location = opportunity.isRemote
    ? "Remote"
    : opportunity.location ?? "";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OpportunityOS//Opportunity Tracker//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:opportunity-${opportunity.id}@opportunityos`,
    `DTSTAMP:${formatIcsDateTimeUtc(now)}`,
    `DTSTART:${formatIcsDateTimeUtc(start)}`,
    `DTEND:${formatIcsDateTimeUtc(end)}`,
    `SUMMARY:${escapeIcsText(`${opportunity.title} — deadline`)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join("\n"))}`,
    ...(location ? [`LOCATION:${escapeIcsText(location)}`] : []),
    ...(opportunity.sourceUrl && isSafeHttpUrl(opportunity.sourceUrl)
      ? [`URL:${opportunity.sourceUrl}`]
      : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Deadline reminder",
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

/** Builds a safe download file name for the .ics route. */
export function icsFileName(title: string): string {
  const safe = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${safe || "opportunity"}-deadline.ics`;
}
