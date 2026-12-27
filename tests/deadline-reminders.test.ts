import { describe, expect, it, vi } from "vitest";

import {
  buildDeadlineReminderEmail,
  DEFAULT_REMINDER_WINDOW_HOURS,
  isDueForReminder,
  readAppBaseUrl,
  readReminderWindowMs,
  sendDeadlineReminderEmail,
  sendDueDeadlineReminders,
  type ReminderOpportunity,
} from "@/lib/reminders/deadlines";

const NOW = new Date("2026-12-10T00:00:00.000Z");
const IN_TWO_DAYS = new Date("2026-12-12T00:00:00.000Z");

function opportunity(
  overrides: Partial<ReminderOpportunity> = {},
): ReminderOpportunity {
  return {
    id: "opp-1",
    title: "Frontend Intern",
    organization: "Acme Labs",
    deadline: IN_TWO_DAYS,
    deadlineTimezone: "Asia/Kolkata",
    applicationStage: "SAVED",
    reminderSentAt: null,
    reminderSentForDeadline: null,
    user: { email: "user@example.com", name: "Asha" },
    ...overrides,
  };
}

const EMAIL_ENV = {
  NODE_ENV: "test",
  RESEND_API_KEY: "test-key",
  REMINDER_FROM_EMAIL: "OpportunityOS <reminders@example.com>",
  APP_BASE_URL: "https://app.example.com",
  REMINDER_WINDOW_HOURS: "48",
} as NodeJS.ProcessEnv;

describe("deadline reminder selection", () => {
  it("reads window hours with a default and clamp", () => {
    expect(readReminderWindowMs({ NODE_ENV: "test" } as NodeJS.ProcessEnv)).toBe(
      DEFAULT_REMINDER_WINDOW_HOURS * 60 * 60 * 1000,
    );
    expect(
      readReminderWindowMs({
        NODE_ENV: "test",
        REMINDER_WINDOW_HOURS: "24",
      } as NodeJS.ProcessEnv),
    ).toBe(24 * 60 * 60 * 1000);
    expect(
      readReminderWindowMs({
        NODE_ENV: "test",
        REMINDER_WINDOW_HOURS: "9999",
      } as NodeJS.ProcessEnv),
    ).toBe(168 * 60 * 60 * 1000);
  });

  it("only selects upcoming deadlines for active stages and skips the same sent deadline", () => {
    const windowMs = 48 * 60 * 60 * 1000;
    expect(isDueForReminder(opportunity(), NOW, windowMs)).toBe(true);
    expect(
      isDueForReminder(
        opportunity({ deadline: new Date("2026-12-20T00:00:00.000Z") }),
        NOW,
        windowMs,
      ),
    ).toBe(false);
    expect(
      isDueForReminder(
        opportunity({ deadline: new Date("2026-12-09T00:00:00.000Z") }),
        NOW,
        windowMs,
      ),
    ).toBe(false);
    expect(
      isDueForReminder(opportunity({ applicationStage: "APPLIED" }), NOW, windowMs),
    ).toBe(false);
    expect(
      isDueForReminder(
        opportunity({ reminderSentForDeadline: IN_TWO_DAYS }),
        NOW,
        windowMs,
      ),
    ).toBe(false);
    expect(
      isDueForReminder(
        opportunity({ reminderSentForDeadline: new Date("2026-12-11T00:00:00.000Z") }),
        NOW,
        windowMs,
      ),
    ).toBe(true);
  });

  it("builds an escaped email with the opportunity link and deadline", () => {
    const message = buildDeadlineReminderEmail(
      opportunity({
        title: "Intern <script>",
        organization: "Acme & Co",
        user: { email: "user@example.com", name: "Asha <b>" },
      }),
      { now: NOW, env: EMAIL_ENV },
    );
    expect(message).not.toBeNull();
    expect(message?.to).toBe("user@example.com");
    expect(message?.subject).toContain("Intern <script>");
    expect(message?.subject).not.toMatch(/[\r\n]/);
    expect(message?.text).toContain(
      "https://app.example.com/opportunities/opp-1",
    );
    expect(message?.text).toContain("2 days left");
    expect(message?.html).toContain("Intern &lt;script&gt;");
    expect(message?.html).toContain("Acme &amp; Co");
    expect(message?.html).toContain("Asha &lt;b&gt;");
  });

  it("falls back to a safe app URL", () => {
    expect(readAppBaseUrl({ NODE_ENV: "test" } as NodeJS.ProcessEnv)).toBe(
      "http://localhost:3000",
    );
    expect(
      readAppBaseUrl({
        NODE_ENV: "test",
        APP_BASE_URL: "javascript:alert(1)",
      } as NodeJS.ProcessEnv),
    ).toBe("http://localhost:3000");
    expect(
      readAppBaseUrl({
        NODE_ENV: "test",
        APP_BASE_URL: "https://app.example.com/",
      } as NodeJS.ProcessEnv),
    ).toBe("https://app.example.com");
  });
});

describe("Resend reminder adapter", () => {
  const message = {
    to: "user@example.com",
    subject: "Deadline reminder",
    text: "Plain text",
    html: "<p>Hello</p>",
  };

  it("returns not-configured without making a request", async () => {
    const fetchImpl = vi.fn();
    const result = await sendDeadlineReminderEmail(message, {
      env: { NODE_ENV: "test" } as NodeJS.ProcessEnv,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result).toEqual({ ok: false, reason: "not-configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("posts to Resend with the server key and returns the message id", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: "email-1" }), { status: 200 }));
    const result = await sendDeadlineReminderEmail(message, {
      env: EMAIL_ENV,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result).toEqual({ ok: true, id: "email-1" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      from: "OpportunityOS <reminders@example.com>",
      to: ["user@example.com"],
      subject: "Deadline reminder",
    });
  });

  it("maps provider and timeout failures without throwing", async () => {
    const failed = await sendDeadlineReminderEmail(message, {
      env: EMAIL_ENV,
      fetchImpl: vi.fn(async () => new Response("nope", { status: 500 })) as unknown as typeof fetch,
    });
    expect(failed).toEqual({ ok: false, reason: "provider-error", status: 500 });

    const timeout = await sendDeadlineReminderEmail(message, {
      env: EMAIL_ENV,
      fetchImpl: vi.fn(async () => {
        const error = new Error("aborted");
        error.name = "TimeoutError";
        throw error;
      }) as unknown as typeof fetch,
    });
    expect(timeout).toEqual({ ok: false, reason: "timeout" });
  });
});

describe("sendDueDeadlineReminders", () => {
  it("does nothing when the email service is not configured", async () => {
    const findMany = vi.fn();
    const result = await sendDueDeadlineReminders({
      db: { opportunity: { findMany, update: vi.fn() } },
      env: { NODE_ENV: "test" } as NodeJS.ProcessEnv,
      now: NOW,
    });
    expect(result).toEqual({
      configured: false,
      candidates: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
    });
    expect(findMany).not.toHaveBeenCalled();
  });

  it("sends due reminders, marks them with the deadline, and isolates failures", async () => {
    const due = opportunity();
    const alreadySent = opportunity({
      id: "opp-2",
      reminderSentForDeadline: IN_TWO_DAYS,
    });
    const failedSend = opportunity({ id: "opp-3" });
    const failedUpdate = opportunity({ id: "opp-4" });

    const findMany = vi.fn(async () => [alreadySent, failedSend, failedUpdate, due]);
    const update = vi.fn(async ({ where }: { where: { id: string } }) => {
      if (where.id === "opp-4") throw new Error("db down");
      return {};
    });
    const sendEmail = vi.fn(async (msg: { to: string; subject: string }) => {
      if (msg.subject.includes("opp-3")) return { ok: false as const, reason: "provider-error" as const };
      return { ok: true as const, id: "email-1" };
    });
    // Give the failed-send item a distinguishable subject.
    failedSend.title = "opp-3 failing send";
    const logs: Array<Record<string, unknown>> = [];

    const result = await sendDueDeadlineReminders({
      db: { opportunity: { findMany, update } },
      env: EMAIL_ENV,
      now: NOW,
      sendEmail,
      log: (event) => logs.push(event as unknown as Record<string, unknown>),
    });

    expect(result).toEqual({
      configured: true,
      candidates: 4,
      sent: 1,
      failed: 2,
      skipped: 1,
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: "opp-1" },
      data: { reminderSentAt: NOW, reminderSentForDeadline: IN_TWO_DAYS },
    });
    expect(update).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "opp-2" } }),
    );
    expect(update).toHaveBeenCalledWith({
      where: { id: "opp-4" },
      data: { reminderSentAt: NOW, reminderSentForDeadline: IN_TWO_DAYS },
    });
    const serializedLogs = JSON.stringify(logs);
    expect(serializedLogs).not.toContain("user@example.com");
    expect(logs.some((entry) => entry.outcome === "send-failed")).toBe(true);
    expect(logs.some((entry) => entry.outcome === "update-failed")).toBe(true);
  });
});
