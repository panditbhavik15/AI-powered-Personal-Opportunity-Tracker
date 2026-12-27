import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockFindUnique = vi.fn();

vi.mock("@/lib/generated/prisma/client", () => {
  class PrismaClient {
    opportunity = { findUnique: mockFindUnique };
  }
  return { PrismaClient };
});

const AUTH_SECRET = "test-secret-at-least-32-chars-long!!";

async function makeToken(): Promise<string> {
  const { SignJWT } = await import("jose");
  return new SignJWT({ email: "t@t.com" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("test-user")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(AUTH_SECRET));
}

describe("proxy auth redirect", () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
    process.env.AUTH_SECRET = AUTH_SECRET;
  });

  afterEach(() => {
    delete process.env.AUTH_SECRET;
    vi.clearAllMocks();
  });

  it("redirects an unauthenticated request to /login", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("http://localhost/opportunities");
    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
  });

  it("redirects a request with an invalid session to /login", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("http://localhost/", {
      headers: { cookie: "opp_session=not-a-jwt" },
    });
    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
  });

  it("lets public paths through without a session", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    for (const path of ["/login", "/setup", "/privacy", "/terms"]) {
      const req = new NextRequest(`http://localhost${path}`);
      const res = await proxy(req);
      expect(res.status).toBe(200);
    }
  });

  it("lets the cron reminder route reach its own secret check without a session", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("http://localhost/api/reminders/deadlines");
    const res = await proxy(req);
    expect(res.status).toBe(200);
  });

  it("still redirects other API paths without a session", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("http://localhost/api/reminders/deadlines/extra");
    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
  });

  it("lets an authenticated request to / through", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    const token = await makeToken();
    const req = new NextRequest("http://localhost/", {
      headers: { cookie: `opp_session=${token}` },
    });
    const res = await proxy(req);
    expect(res.status).toBe(200);
  });
});
