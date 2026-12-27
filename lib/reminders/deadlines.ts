// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Optional deadline reminder delivery. Nothing here runs unless both the cron
// secret and the Resend email settings are configured on the server.

import { formatDeadlineInTimezone, getDaysRemaining } from "@/lib/deadline";

export const DEFAULT_REMINDER_WINDOW_HOURS = 48;
export const MAX_REMINDER_WINDOW_HOURS = 168;
export const REMINDER_STAGES = ["SAVED", "PREPARING", "READY_TO_APPLY"] as const;

export interface ReminderOpportunity {
  id: string;
  title: string;
  organization: string;
  deadline: Date | null;
  deadlineTimezone: string;
  applicationStage: string;
  reminderSentAt?: Date | null;
  reminderSentForDeadline?: Date | null;
  user: {
    email: string;
    name: string | null;
  };
}

export function readReminderWindowMs(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = (env.REMINDER_WINDOW_HOURS ?? "").trim();
  const parsed = Number(raw);
  const hours =
    raw && Number.isFinite(parsed) && parsed > 0
      ? Math.min(parsed, MAX_REMINDER_WINDOW_HOURS)
      : DEFAULT_REMINDER_WINDOW_HOURS;
  return hours * 60 * 60 * 1000;
}

export function isReminderDeliveryConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(
    (env.RESEND_API_KEY ?? "").trim() &&
      (env.REMINDER_FROM_EMAIL ?? "").trim(),
  );
}

export function readAppBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = (env.APP_BASE_URL ?? "").trim().replace(/\/+$/, "");
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString().replace(/\/+$/, "");
      }
    } catch {
      // Fall through to the local default.
    }
  }
  return "http://localhost:3000";
}

export function isDueForReminder(
  opportunity: ReminderOpportunity,
  now: Date,
  windowMs: number,
): boolean {
  if (!opportunity.deadline) return false;
  if (!(REMINDER_STAGES as readonly string[]).includes(opportunity.applicationStage)) {
    return false;
  }
  const deadlineMs = opportunity.deadline.getTime();
  const nowMs = now.getTime();
  if (Number.isNaN(deadlineMs)) return false;
  if (deadlineMs < nowMs || deadlineMs > nowMs + windowMs) return false;
  if (
    opportunity.reminderSentForDeadline &&
    opportunity.reminderSentForDeadline.getTime() === deadlineMs
  ) {
    return false;
  }
  return true;
}

export function selectDueReminders(
  opportunities: ReminderOpportunity[],
  now: Date,
  windowMs: number,
): ReminderOpportunity[] {
  return opportunities
    .filter((opportunity) => isDueForReminder(opportunity, now, windowMs))
    .sort((a, b) => (a.deadline?.getTime() ?? 0) - (b.deadline?.getTime() ?? 0));
}

export interface ReminderEmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildDeadlineReminderEmail(
  opportunity: ReminderOpportunity,
  options: { now?: Date; env?: NodeJS.ProcessEnv } = {},
): ReminderEmailMessage | null {
  if (!opportunity.deadline) return null;
  const now = options.now ?? new Date();
  const env = options.env ?? process.env;
  const appUrl = readAppBaseUrl(env);
  const opportunityUrl = `${appUrl}/opportunities/${encodeURIComponent(opportunity.id)}`;
  const formattedDeadline = formatDeadlineInTimezone(
    opportunity.deadline,
    opportunity.deadlineTimezone,
  );
  const daysRemaining = getDaysRemaining(opportunity.deadline, now);
  const greetingName = opportunity.user.name?.trim() || "there";
  const urgency =
    daysRemaining <= 0
      ? "due today"
      : `${daysRemaining} day${daysRemaining === 1 ? "" : "s"} left`;

  const subject = `Deadline reminder: ${opportunity.title} at ${opportunity.organization}`
    .replace(/[\r\n]+/g, " ")
    .slice(0, 200);

  const text = [
    `Hi ${greetingName},`,
    "",
    `The deadline for ${opportunity.title} at ${opportunity.organization} is coming up.`,
    "",
    `Deadline: ${formattedDeadline} (${opportunity.deadlineTimezone})`,
    `Time remaining: ${urgency}`,
    "",
    `Open it in OpportunityOS: ${opportunityUrl}`,
    "",
    "You are receiving this because you track this opportunity in OpportunityOS.",
  ].join("\n");

  const html = [
    `<p>Hi ${escapeHtml(greetingName)},</p>`,
    `<p>The deadline for <strong>${escapeHtml(opportunity.title)}</strong> at <strong>${escapeHtml(opportunity.organization)}</strong> is coming up.</p>`,
    `<p><strong>Deadline:</strong> ${escapeHtml(formattedDeadline)} (${escapeHtml(opportunity.deadlineTimezone)})<br />`,
    `<strong>Time remaining:</strong> ${escapeHtml(urgency)}</p>`,
    `<p><a href="${escapeHtml(opportunityUrl)}">Open it in OpportunityOS</a></p>`,
    "<p>You are receiving this because you track this opportunity in OpportunityOS.</p>",
  ].join("\n");

  return { to: opportunity.user.email, subject, text, html };
}

export type SendReminderEmailResult =
  | { ok: true; id?: string }
  | {
      ok: false;
      reason: "not-configured" | "timeout" | "network-error" | "provider-error";
      status?: number;
    };

export async function sendDeadlineReminderEmail(
  message: ReminderEmailMessage,
  options: {
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<SendReminderEmailResult> {
  const env = options.env ?? process.env;
  if (!isReminderDeliveryConfigured(env)) {
    return { ok: false, reason: "not-configured" };
  }
  const apiKey = (env.RESEND_API_KEY ?? "").trim();
  const from = (env.REMINDER_FROM_EMAIL ?? "").trim();
  const fetchImpl = options.fetchImpl ?? fetch;
  const signal = AbortSignal.timeout(options.timeoutMs ?? 10000);

  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal,
    });
    if (!response.ok) {
      return { ok: false, reason: "provider-error", status: response.status };
    }
    const body = (await response.json().catch(() => null)) as { id?: unknown } | null;
    const id = typeof body?.id === "string" ? body.id : undefined;
    return { ok: true, ...(id ? { id } : {}) };
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    return {
      ok: false,
      reason:
        name === "AbortError" || name === "TimeoutError"
          ? "timeout"
          : "network-error",
    };
  }
}

export interface DeadlineReminderLogEvent {
  event: "deadline_reminder";
  opportunityId: string;
  outcome: "sent" | "send-failed" | "update-failed";
  reason?: string;
}

export interface DeadlineReminderDb {
  opportunity: {
    findMany(args: {
      where: Record<string, unknown>;
      select: Record<string, unknown>;
      orderBy: Record<string, unknown>;
      take: number;
    }): Promise<ReminderOpportunity[]>;
    update(args: {
      where: { id: string };
      data: { reminderSentAt: Date; reminderSentForDeadline: Date };
    }): Promise<unknown>;
  };
}

export interface SendDueDeadlineRemindersDeps {
  db: DeadlineReminderDb;
  env?: NodeJS.ProcessEnv;
  now?: Date;
  sendEmail?: (
    message: ReminderEmailMessage,
  ) => Promise<SendReminderEmailResult>;
  log?: (event: DeadlineReminderLogEvent) => void;
}

export interface DeadlineReminderRunResult {
  configured: boolean;
  candidates: number;
  sent: number;
  failed: number;
  skipped: number;
}

function defaultLog(event: DeadlineReminderLogEvent): void {
  console.info(JSON.stringify(event));
}

export async function sendDueDeadlineReminders(
  deps: SendDueDeadlineRemindersDeps,
): Promise<DeadlineReminderRunResult> {
  const env = deps.env ?? process.env;
  if (!isReminderDeliveryConfigured(env)) {
    return { configured: false, candidates: 0, sent: 0, failed: 0, skipped: 0 };
  }

  const now = deps.now ?? new Date();
  const windowMs = readReminderWindowMs(env);
  const windowEnd = new Date(now.getTime() + windowMs);
  const sendEmail =
    deps.sendEmail ??
    ((message: ReminderEmailMessage) =>
      sendDeadlineReminderEmail(message, { env }));
  const log = deps.log ?? defaultLog;

  const rows = await deps.db.opportunity.findMany({
    where: {
      deadline: { gte: now, lte: windowEnd },
      applicationStage: { in: [...REMINDER_STAGES] },
    },
    select: {
      id: true,
      title: true,
      organization: true,
      deadline: true,
      deadlineTimezone: true,
      applicationStage: true,
      reminderSentAt: true,
      reminderSentForDeadline: true,
      user: { select: { email: true, name: true } },
    },
    orderBy: { deadline: "asc" },
    take: 500,
  });

  const due = selectDueReminders(rows, now, windowMs);
  let sent = 0;
  let failed = 0;

  for (const opportunity of due) {
    const deadline = opportunity.deadline;
    if (!deadline) continue;
    const message = buildDeadlineReminderEmail(opportunity, { now, env });
    if (!message) continue;

    const result = await sendEmail(message);
    if (!result.ok) {
      failed += 1;
      log({
        event: "deadline_reminder",
        opportunityId: opportunity.id,
        outcome: "send-failed",
        reason: result.reason,
      });
      continue;
    }

    try {
      await deps.db.opportunity.update({
        where: { id: opportunity.id },
        data: {
          reminderSentAt: now,
          reminderSentForDeadline: deadline,
        },
      });
      sent += 1;
      log({
        event: "deadline_reminder",
        opportunityId: opportunity.id,
        outcome: "sent",
      });
    } catch {
      failed += 1;
      log({
        event: "deadline_reminder",
        opportunityId: opportunity.id,
        outcome: "update-failed",
        reason: "update-failed",
      });
    }
  }

  return {
    configured: true,
    candidates: rows.length,
    sent,
    failed,
    skipped: rows.length - due.length,
  };
}
