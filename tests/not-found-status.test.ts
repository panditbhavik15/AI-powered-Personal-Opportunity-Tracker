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

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
}));

vi.mock("@/lib/auth", () => ({
  readSession: vi.fn().mockResolvedValue(null),
  requireUserId: vi.fn().mockRejectedValue(new Error("UNAUTHENTICATED")),
}));

const { generateMetadata: detailMeta } = await import(
  "@/app/opportunities/[id]/page"
);
const { generateMetadata: editMeta } = await import(
  "@/app/opportunities/[id]/edit/page"
);
const { proxy } = await import("@/proxy");

describe("missing opportunity returns 404", () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
    process.env.AUTH_SECRET = AUTH_SECRET;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("detail page calls notFound when the record is missing", async () => {
    mockFindUnique.mockResolvedValue(null);
    await expect(
      detailMeta({ params: Promise.resolve({ id: "missing" }) }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("edit page calls notFound when the record is missing", async () => {
    mockFindUnique.mockResolvedValue(null);
    await expect(
      editMeta({ params: Promise.resolve({ id: "missing" }) }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("proxy returns 404 before streaming for a missing record", async () => {
    mockFindUnique.mockResolvedValue(null);
    const token = await makeToken();
    const req = new (await import("next/server")).NextRequest(
      "http://localhost/opportunities/missing-id",
      { headers: { cookie: `opp_session=${token}` } },
    );
    const res = await proxy(req);
    expect(res.status).toBe(404);
  });

  it("proxy returns 404 for a missing record on the edit route", async () => {
    mockFindUnique.mockResolvedValue(null);
    const { NextRequest } = await import("next/server");
    const token = await makeToken();
    const req = new NextRequest("http://localhost/opportunities/missing-id/edit", {
      headers: { cookie: `opp_session=${token}` },
    });
    const res = await proxy(req);
    expect(res.status).toBe(404);
  });

  it("proxy lets an existing record through", async () => {
    mockFindUnique.mockResolvedValue({ id: "exists" });
    const { NextRequest } = await import("next/server");
    const token = await makeToken();
    const req = new NextRequest("http://localhost/opportunities/exists", {
      headers: { cookie: `opp_session=${token}` },
    });
    const res = await proxy(req);
    expect(res.status).toBe(200);
  });

  it("proxy skips the DB check for RSC requests", async () => {
    mockFindUnique.mockResolvedValue(null);
    const { NextRequest } = await import("next/server");
    const token = await makeToken();
    const req = new NextRequest("http://localhost/opportunities/missing-id", {
      headers: { rsc: "1", cookie: `opp_session=${token}` },
    });
    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("proxy skips reserved segments", async () => {
    const { NextRequest } = await import("next/server");
    const token = await makeToken();
    const req = new NextRequest("http://localhost/opportunities/new", {
      headers: { cookie: `opp_session=${token}` },
    });
    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(mockFindUnique).not.toHaveBeenCalled();
  });
});
