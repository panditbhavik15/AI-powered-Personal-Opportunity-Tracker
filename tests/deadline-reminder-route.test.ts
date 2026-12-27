import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockFindMany = vi.fn();
const mockUpdate = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    opportunity: {
      findMany: mockFindMany,
      update: mockUpdate,
    },
  },
}));

const { GET, POST } = await import("@/app/api/reminders/deadlines/route");

const ENV_KEYS = [
  "CRON_SECRET",
  "RESEND_API_KEY",
  "REMINDER_FROM_EMAIL",
  "APP_BASE_URL",
  "REMINDER_WINDOW_HOURS",
] as const;

const ORIGINAL_ENV = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
) as Record<(typeof ENV_KEYS)[number], string | undefined>;

function clearEnv(): void {
  for (const key of ENV_KEYS) delete process.env[key];
}

function request(path = "http://localhost/api/reminders/deadlines", auth?: string) {
  return new Request(path, {
    method: "GET",
    headers: auth ? { authorization: auth } : undefined,
  });
}

describe("deadline reminder cron route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearEnv();
    mockFindMany.mockResolvedValue([]);
    mockUpdate.mockResolvedValue({});
  });

  afterEach(() => {
    clearEnv();
    for (const key of ENV_KEYS) {
      if (ORIGINAL_ENV[key] !== undefined) process.env[key] = ORIGINAL_ENV[key];
    }
    vi.unstubAllGlobals();
  });

  it("returns 503 when CRON_SECRET is not configured", async () => {
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, configured: false });
    expect(mockFindMany).not.toHaveBeenCalled();
  });

  it("rejects missing or wrong bearer tokens", async () => {
    process.env.CRON_SECRET = "cron-secret";
    const missing = await GET(request());
    expect(missing.status).toBe(401);
    const wrong = await GET(request(undefined, "Bearer nope"));
    expect(wrong.status).toBe(401);
    expect(mockFindMany).not.toHaveBeenCalled();
  });

  it("returns 503 when the email service is not configured", async () => {
    process.env.CRON_SECRET = "cron-secret";
    const response = await GET(request(undefined, "Bearer cron-secret"));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, configured: false });
    expect(mockFindMany).not.toHaveBeenCalled();

    const post = await POST(
      new Request("http://localhost/api/reminders/deadlines", {
        method: "POST",
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(post.status).toBe(503);
  });

  it("sends due reminders and returns counts without leaking user emails", async () => {
    process.env.CRON_SECRET = "cron-secret";
    process.env.RESEND_API_KEY = "resend-key";
    process.env.REMINDER_FROM_EMAIL = "OpportunityOS <reminders@example.com>";
    process.env.APP_BASE_URL = "https://app.example.com";

    const deadline = new Date(Date.now() + 24 * 60 * 60 * 1000);
    mockFindMany.mockResolvedValue([
      {
        id: "opp-1",
        title: "Frontend Intern",
        organization: "Acme Labs",
        deadline,
        deadlineTimezone: "Asia/Kolkata",
        applicationStage: "SAVED",
        reminderSentAt: null,
        reminderSentForDeadline: null,
        user: { email: "private@example.com", name: "Asha" },
      },
    ]);
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ id: "email-1" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(request(undefined, "Bearer cron-secret"));
    const bodyText = await response.text();

    expect(response.status).toBe(200);
    expect(JSON.parse(bodyText)).toMatchObject({
      ok: true,
      configured: true,
      candidates: 1,
      sent: 1,
      failed: 0,
      skipped: 0,
    });
    expect(bodyText).not.toContain("private@example.com");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).authorization).toBe(
      "Bearer resend-key",
    );
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "opp-1" },
      data: { reminderSentAt: expect.any(Date), reminderSentForDeadline: deadline },
    });
  });
});
