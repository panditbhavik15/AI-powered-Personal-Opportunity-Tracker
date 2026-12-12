import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// These tests hit a real PostgreSQL database. They are skipped unless
// DATABASE_URL is set, so unit-test runs stay hermetic.
const hasDb = Boolean(process.env.DATABASE_URL);

const cookieStore = new Map<string, string>();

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
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

describe.skipIf(!hasDb)("auth integration", () => {
  beforeEach(async () => {
    const { db } = await import("@/lib/db");
    await db.opportunity.deleteMany();
    await db.user.deleteMany();
    cookieStore.clear();
  });

  afterEach(async () => {
    const { db } = await import("@/lib/db");
    await db.opportunity.deleteMany();
    await db.user.deleteMany();
  });

  async function setSession(userId: string, email: string) {
    const { createSessionToken, setSessionCookie } = await import("@/lib/auth");
    const token = await createSessionToken({ userId, email });
    await setSessionCookie(token);
  }

  it("registers the first account, then closes registration", async () => {
    const { registerAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "first@example.com");
    fd.set("password", "password123");
    fd.set("consent", "on");
    await expect(registerAction({ attempt: 0 }, fd)).rejects.toThrow("NEXT_REDIRECT:/");

    const fd2 = new FormData();
    fd2.set("email", "second@example.com");
    fd2.set("password", "password123");
    fd2.set("consent", "on");
    const result = await registerAction({ attempt: 0 }, fd2);
    expect(result.error).toContain("Registration is closed");
  });

  it("signs in with valid credentials and rejects bad ones", async () => {
    const { registerAction, loginAction } = await import("@/lib/actions/auth");
    const fd = new FormData();
    fd.set("email", "user@example.com");
    fd.set("password", "password123");
    fd.set("consent", "on");
    await expect(registerAction({ attempt: 0 }, fd)).rejects.toThrow("NEXT_REDIRECT:/");

    const bad = new FormData();
    bad.set("email", "user@example.com");
    bad.set("password", "wrong-password");
    const badResult = await loginAction({ attempt: 0 }, bad);
    expect(badResult.error).toBe("Invalid email or password.");

    const good = new FormData();
    good.set("email", "user@example.com");
    good.set("password", "password123");
    await expect(loginAction({ attempt: 0 }, good)).rejects.toThrow("NEXT_REDIRECT:/");
  });

  it("isolates opportunities between users", async () => {
    const { db } = await import("@/lib/db");
    const { hashPassword } = await import("@/lib/auth");
    const hash = await hashPassword("password123");
    const userA = await db.user.create({ data: { email: "a@example.com", passwordHash: hash } });
    const userB = await db.user.create({ data: { email: "b@example.com", passwordHash: hash } });

    await setSession(userA.id, userA.email);
    const { createOpportunityAction } = await import("@/lib/actions/opportunity");
    const fd = new FormData();
    fd.set("title", "A's opportunity");
    fd.set("organization", "Org A");
    fd.set("category", "INTERNSHIP");
    await expect(createOpportunityAction({ attempt: 0 }, fd)).rejects.toThrow("NEXT_REDIRECT:/opportunities");

    await setSession(userB.id, userB.email);
    const list = await db.opportunity.findMany({ where: { userId: userB.id } });
    expect(list).toHaveLength(0);

    const all = await db.opportunity.findMany();
    expect(all).toHaveLength(1);
    expect(all[0].userId).toBe(userA.id);
  });

  it("deletes the account and its opportunities", async () => {
    const { db } = await import("@/lib/db");
    const { hashPassword } = await import("@/lib/auth");
    const hash = await hashPassword("password123");
    const user = await db.user.create({ data: { email: "del@example.com", passwordHash: hash } });
    await db.opportunity.create({
      data: { title: "Opp", organization: "Org", category: "INTERNSHIP", userId: user.id },
    });

    await setSession(user.id, user.email);
    const { deleteAccountAction } = await import("@/lib/actions/auth");
    await expect(deleteAccountAction()).rejects.toThrow("NEXT_REDIRECT:/login");

    expect(await db.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await db.opportunity.count({ where: { userId: user.id } })).toBe(0);
  });
});
