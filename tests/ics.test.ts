// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildDeadlineIcs,
  escapeIcsText,
  formatIcsDateTimeUtc,
  icsFileName,
} from "@/lib/ics";
import { buildBookmarklet } from "@/lib/bookmarklet";

const mockReadSession = vi.fn();
const mockFindUnique = vi.fn();

vi.mock("@/lib/auth", () => ({ readSession: mockReadSession }));
vi.mock("@/lib/db", () => ({
  db: { opportunity: { findUnique: mockFindUnique } },
}));

const { GET } = await import("@/app/opportunities/[id]/calendar/route");

const OPP = {
  id: "opp-1",
  title: "Frontend Intern, React; paid",
  organization: "Acme Labs",
  category: "INTERNSHIP" as const,
  deadline: new Date("2026-12-20T18:29:00.000Z"),
  deadlineTimezone: "Asia/Kolkata",
  location: "Bengaluru, India",
  isRemote: false,
  sourceUrl: "https://example.com/role",
  eligibility: "Final-year students",
  notes: "Line one\nLine two",
  status: "DISCOVERED" as const,
};

describe("ics helpers", () => {
  it("formats dates as UTC iCalendar timestamps", () => {
    expect(formatIcsDateTimeUtc(new Date("2026-12-20T18:29:00.000Z"))).toBe(
      "20261220T182900Z",
    );
  });

  it("escapes special characters and newlines", () => {
    expect(escapeIcsText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("builds a valid single-event calendar with an alarm", () => {
    const ics = buildDeadlineIcs(OPP, new Date("2026-12-15T00:00:00.000Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20261220T182900Z");
    expect(ics).toContain("DTEND:20261220T185900Z");
    expect(ics).toContain("DTSTAMP:20261215T000000Z");
    expect(ics).toContain("UID:opportunity-opp-1@opportunityos");
    expect(ics).toContain("SUMMARY:Frontend Intern\\, React\\; paid — deadline");
    expect(ics).toContain("LOCATION:Bengaluru\\, India");
    expect(ics).toContain("URL:https://example.com/role");
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    for (const line of ics.split("\r\n")) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
  });

  it("omits unsafe URLs and uses Remote as the location for remote roles", () => {
    const ics = buildDeadlineIcs(
      { ...OPP, isRemote: true, sourceUrl: "javascript:alert(1)" },
      new Date("2026-12-15T00:00:00.000Z"),
    );
    expect(ics).not.toContain("javascript:");
    expect(ics).toContain("LOCATION:Remote");
    expect(ics).not.toContain("URL:");
  });

  it("creates a safe file name", () => {
    expect(icsFileName("Frontend Intern / 2027!")).toBe(
      "frontend-intern-2027-deadline.ics",
    );
    expect(icsFileName("***")).toBe("opportunity-deadline.ics");
  });
});

describe("calendar route", () => {
  beforeEach(() => {
    mockReadSession.mockReset();
    mockFindUnique.mockReset();
  });

  it("rejects unauthenticated requests", async () => {
    mockReadSession.mockResolvedValue(null);
    const res = await GET(new Request("http://localhost/opportunities/opp-1/calendar"), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(res.status).toBe(401);
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing or other-user opportunity", async () => {
    mockReadSession.mockResolvedValue({ userId: "user-1", email: "a@b.com" });
    mockFindUnique.mockResolvedValueOnce(null);
    const missing = await GET(new Request("http://localhost/x"), {
      params: Promise.resolve({ id: "missing" }),
    });
    expect(missing.status).toBe(404);

    mockFindUnique.mockResolvedValueOnce({ ...OPP, userId: "other-user" });
    const notOwned = await GET(new Request("http://localhost/x"), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(notOwned.status).toBe(404);
  });

  it("returns 404 when the opportunity has no deadline", async () => {
    mockReadSession.mockResolvedValue({ userId: "user-1", email: "a@b.com" });
    mockFindUnique.mockResolvedValueOnce({ ...OPP, userId: "user-1", deadline: null });
    const res = await GET(new Request("http://localhost/x"), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(res.status).toBe(404);
  });

  it("returns the calendar file with download headers", async () => {
    mockReadSession.mockResolvedValue({ userId: "user-1", email: "a@b.com" });
    mockFindUnique.mockResolvedValueOnce({ ...OPP, userId: "user-1" });
    const res = await GET(new Request("http://localhost/x"), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/calendar");
    expect(res.headers.get("content-disposition")).toContain(
      'filename="frontend-intern-react-paid-deadline.ics"',
    );
    const body = await res.text();
    expect(body).toContain("BEGIN:VCALENDAR");
    expect(body).toContain("DTSTART:20261220T182900Z");
  });
});

describe("bookmarklet", () => {
  it("builds a javascript URL that opens the import page with the tab URL", () => {
    const code = buildBookmarklet("https://tracker.example.com/");
    expect(code.startsWith("javascript:")).toBe(true);
    expect(code).toContain(
      '"https://tracker.example.com/opportunities/import?url="',
    );
    expect(code).toContain("encodeURIComponent(location.href)");
    expect(code).not.toContain("\n");
  });
});
