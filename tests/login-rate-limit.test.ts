import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import type { AuthFormState } from "@/lib/actions/auth";

interface FakeUser {
  id: string;
  email: string;
  passwordHash: string;
}

type AttemptResult = AuthFormState & { redirected?: true };

const users = new Map<string, FakeUser>();

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { email: string } }) => {
        return users.get(where.email) ?? null;
      }),
      count: vi.fn().mockResolvedValue(2),
      create: vi.fn(),
      delete: vi.fn(),
    },
    opportunity: { findUnique: vi.fn().mockResolvedValue(null), deleteMany: vi.fn() },
  },
}));

const cookieStore = new Map<string, string>();
const requestHeaders = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
  headers: vi.fn().mockResolvedValue({
    get: (name: string) => requestHeaders.get(name) ?? null,
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const PASSWORD = "right-password-123";
const EMAIL = "a@x.com";
const OTHER_EMAIL = "other@x.com";
const TIMEOUT_MS = 20_000;

async function attemptLogin(email: string, password: string): Promise<AttemptResult> {
  const { loginAction } = await import("@/lib/actions/auth");
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  try {
    return await loginAction({ attempt: 0 }, formData);
  } catch (error) {
    if (String(error).includes("NEXT_REDIRECT")) {
      return { redirected: true };
    }
    throw error;
  }
}

describe("login rate limit", () => {
  beforeAll(async () => {
    // A cheap hash keeps this suite fast. app code uses cost 12.
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    users.set(EMAIL, { id: "u1", email: EMAIL, passwordHash });
    users.set(OTHER_EMAIL, { id: "u2", email: OTHER_EMAIL, passwordHash });
  });

  beforeEach(async () => {
    const { resetAllLoginLimits } = await import("@/lib/rate-limit");
    resetAllLoginLimits();
    cookieStore.clear();
    requestHeaders.clear();
    process.env.DATABASE_URL = "mysql://localhost:3306/test";
    process.env.AUTH_SECRET = "test-secret-at-least-32-chars-long!";
  });

  afterEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.AUTH_SECRET;
  });

  it(
    "locks the email after five failures, even for the right password",
    async () => {
      for (let i = 0; i < 5; i += 1) {
        const result = await attemptLogin(EMAIL, "wrong-password");
        expect(result.error).toBe("Invalid email or password.");
      }

      const blocked = await attemptLogin(EMAIL, PASSWORD);
      expect(blocked.error).toContain("Too many failed sign-in attempts");
      expect(blocked.error).toContain("15 minutes");
      expect(cookieStore.get("opp_session")).toBeUndefined();
    },
    TIMEOUT_MS,
  );

  it(
    "does not lock a different email",
    async () => {
      for (let i = 0; i < 5; i += 1) {
        await attemptLogin(EMAIL, "wrong-password");
      }

      const other = await attemptLogin(OTHER_EMAIL, PASSWORD);
      expect(other.redirected).toBe(true);
      expect(cookieStore.get("opp_session")).toBeTruthy();
    },
    TIMEOUT_MS,
  );

  it(
    "resets the email count after a successful sign-in",
    async () => {
      for (let i = 0; i < 4; i += 1) {
        await attemptLogin(EMAIL, "wrong-password");
      }

      const ok = await attemptLogin(EMAIL, PASSWORD);
      expect(ok.redirected).toBe(true);

      for (let i = 0; i < 4; i += 1) {
        const result = await attemptLogin(EMAIL, "wrong-password");
        expect(result.error).toBe("Invalid email or password.");
      }
    },
    TIMEOUT_MS,
  );

  it(
    "counts failures per client IP as well as per email",
    async () => {
      requestHeaders.set("x-forwarded-for", "203.0.113.7, 10.0.0.1");

      for (let i = 0; i < 5; i += 1) {
        await attemptLogin(`guess${i}@x.com`, "wrong-password");
      }

      const blocked = await attemptLogin(EMAIL, PASSWORD);
      expect(blocked.error).toContain("Too many failed sign-in attempts");
      expect(cookieStore.get("opp_session")).toBeUndefined();
    },
    TIMEOUT_MS,
  );
});

describe("rate limit bucket", () => {
  it("blocks for the lockout time and then allows again", async () => {
    const { checkLoginAllowed, recordLoginFailure, LOGIN_LOCKOUT_MS } = await import(
      "@/lib/rate-limit"
    );
    const keys = ["email:unit@x.com"];
    const start = 1_000_000;

    for (let i = 0; i < 5; i += 1) {
      recordLoginFailure(keys, start);
    }

    const locked = checkLoginAllowed(keys, start + 1_000);
    expect(locked.allowed).toBe(false);
    expect(locked.retryAfterSeconds).toBeGreaterThan(0);

    const later = checkLoginAllowed(keys, start + LOGIN_LOCKOUT_MS + 1);
    expect(later.allowed).toBe(true);
  });

  it("forgets failures after the window ends", async () => {
    const { checkLoginAllowed, recordLoginFailure, LOGIN_WINDOW_MS } = await import(
      "@/lib/rate-limit"
    );
    const keys = ["email:window@x.com"];
    const start = 2_000_000;

    for (let i = 0; i < 4; i += 1) {
      recordLoginFailure(keys, start);
    }
    expect(checkLoginAllowed(keys, start).allowed).toBe(true);

    recordLoginFailure(keys, start + LOGIN_WINDOW_MS + 1);
    expect(checkLoginAllowed(keys, start + LOGIN_WINDOW_MS + 2).allowed).toBe(true);
  });
});
