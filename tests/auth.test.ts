import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockUserCount = vi.fn();
const mockOpportunityDeleteMany = vi.fn();
const mockUserFindUnique = vi.fn();
const mockUserCreate = vi.fn();
const mockUserDelete = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      count: mockUserCount,
      findUnique: mockUserFindUnique,
      create: mockUserCreate,
      delete: mockUserDelete,
    },
    opportunity: {
      findUnique: vi.fn().mockResolvedValue(null),
      deleteMany: mockOpportunityDeleteMany,
    },
  },
}));

const cookieStore = new Map<string, string>();
const mockCookies = {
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
};

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue(mockCookies),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const AUTH_SECRET = "test-secret-at-least-32-chars-long!!";

describe("auth", () => {
  beforeEach(() => {
    cookieStore.clear();
    vi.clearAllMocks();
    process.env.DATABASE_URL = "postgresql://localhost:5432/test";
    process.env.AUTH_SECRET = AUTH_SECRET;
  });

  afterEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.AUTH_SECRET;
  });

  it("hashes and verifies a password", async () => {
    const { hashPassword, verifyPassword } = await import("@/lib/auth");
    const hash = await hashPassword("correct-horse-battery");
    expect(hash).not.toBe("correct-horse-battery");
    expect(await verifyPassword("correct-horse-battery", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  it("creates and reads a session token", async () => {
    const { createSessionToken, readSession, setSessionCookie } = await import("@/lib/auth");
    const token = await createSessionToken({ userId: "u1", email: "a@b.com" });
    await setSessionCookie(token);
    const session = await readSession();
    expect(session).toEqual({ userId: "u1", email: "a@b.com" });
  });

  it("returns null when there is no session cookie", async () => {
    const { readSession } = await import("@/lib/auth");
    expect(await readSession()).toBeNull();
  });

  it("returns null for an invalid token", async () => {
    cookieStore.set("opp_session", "not-a-jwt");
    const { readSession } = await import("@/lib/auth");
    expect(await readSession()).toBeNull();
  });

  it("registerAction requires consent", async () => {
    mockUserCount.mockResolvedValue(0);
    const { registerAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "new@x.com");
    fd.set("password", "password123");
    const result = await registerAction({ attempt: 0 }, fd);
    expect(result.error).toContain("agree to the Terms");
    expect(mockUserCreate).not.toHaveBeenCalled();
  });

  it("registerAction closes registration after the first account", async () => {
    mockUserCount.mockResolvedValue(1);
    const { registerAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "new@x.com");
    fd.set("password", "password123");
    fd.set("consent", "on");
    const result = await registerAction({ attempt: 0 }, fd);
    expect(result.error).toContain("Registration is closed");
    expect(mockUserCreate).not.toHaveBeenCalled();
  });

  it("registerAction creates the first account and redirects", async () => {
    mockUserCount.mockResolvedValue(0);
    mockUserCreate.mockResolvedValue({ id: "u1", email: "new@x.com" });
    const { registerAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "new@x.com");
    fd.set("password", "password123");
    fd.set("consent", "on");
    await expect(registerAction({ attempt: 0 }, fd)).rejects.toThrow("NEXT_REDIRECT:/");
    expect(mockUserCreate).toHaveBeenCalled();
    expect(cookieStore.get("opp_session")).toBeTruthy();
  });

  it("loginAction rejects an unknown email", async () => {
    mockUserFindUnique.mockResolvedValue(null);
    const { loginAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "nope@x.com");
    fd.set("password", "password123");
    const result = await loginAction({ attempt: 0 }, fd);
    expect(result.error).toBe("Invalid email or password.");
  });

  it("loginAction rejects a wrong password", async () => {
    const { hashPassword } = await import("@/lib/auth");
    const hash = await hashPassword("right-password");
    mockUserFindUnique.mockResolvedValue({ id: "u1", email: "a@x.com", passwordHash: hash });
    const { loginAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "a@x.com");
    fd.set("password", "wrong-password");
    const result = await loginAction({ attempt: 0 }, fd);
    expect(result.error).toBe("Invalid email or password.");
  });

  it("loginAction signs in with valid credentials and redirects", async () => {
    const { hashPassword } = await import("@/lib/auth");
    const hash = await hashPassword("right-password");
    mockUserFindUnique.mockResolvedValue({ id: "u1", email: "a@x.com", passwordHash: hash });
    const { loginAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "a@x.com");
    fd.set("password", "right-password");
    await expect(loginAction({ attempt: 0 }, fd)).rejects.toThrow("NEXT_REDIRECT:/");
    expect(cookieStore.get("opp_session")).toBeTruthy();
  });

  it("deleteAccountAction removes data and redirects to /login", async () => {
    const { createSessionToken, setSessionCookie } = await import("@/lib/auth");
    const token = await createSessionToken({ userId: "u1", email: "a@x.com" });
    await setSessionCookie(token);
    mockOpportunityDeleteMany.mockResolvedValue({ count: 2 });
    mockUserDelete.mockResolvedValue({ id: "u1" });
    const { deleteAccountAction } = await import("@/lib/actions/auth");
    await expect(deleteAccountAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockOpportunityDeleteMany).toHaveBeenCalledWith({ where: { userId: "u1" } });
    expect(mockUserDelete).toHaveBeenCalledWith({ where: { id: "u1" } });
    expect(cookieStore.get("opp_session")).toBeUndefined();
  });

  it("logoutAction clears the cookie and redirects to /login", async () => {
    cookieStore.set("opp_session", "some-token");
    const { logoutAction } = await import("@/lib/actions/auth");
    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(cookieStore.get("opp_session")).toBeUndefined();
  });
});
