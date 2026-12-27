// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Protected cron endpoint for optional deadline reminder emails.
// Configure CRON_SECRET, RESEND_API_KEY, and REMINDER_FROM_EMAIL on the server.
// The endpoint stays inactive and returns 503 until those values are set.

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  isReminderDeliveryConfigured,
  sendDueDeadlineReminders,
  type DeadlineReminderDb,
} from "@/lib/reminders/deadlines";

export const dynamic = "force-dynamic";

function secretsMatch(provided: string, expected: string): boolean {
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

async function handle(request: Request): Promise<NextResponse> {
  const expected = (process.env.CRON_SECRET ?? "").trim();
  if (!expected) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Reminders are not configured." },
      { status: 503 },
    );
  }

  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match || !secretsMatch(match[1].trim(), expected)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  if (!isReminderDeliveryConfigured(process.env)) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error: "Email delivery is not configured.",
      },
      { status: 503 },
    );
  }

  try {
    // Prisma's generic findMany signature is wider than the narrow subset the
    // reminder runner reads; the selected fields are pinned in the runner.
    const result = await sendDueDeadlineReminders({
      db: db as unknown as DeadlineReminderDb,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not process reminders." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request): Promise<NextResponse> {
  return handle(request);
}

export async function POST(request: Request): Promise<NextResponse> {
  return handle(request);
}
