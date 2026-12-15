import { Prisma } from "@/lib/generated/prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    opportunity: {
      create: mockCreate,
      update: mockUpdate,
      delete: mockDelete,
      findUnique: vi.fn().mockResolvedValue({ userId: "test-user" }),
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  requireUserId: vi.fn().mockResolvedValue("test-user"),
  readSession: vi.fn().mockResolvedValue({ userId: "test-user", email: "t@t.com" }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const {
  createOpportunityAction,
  updateOpportunityAction,
  updateOpportunityStatusAction,
  deleteOpportunityAction,
} = await import("@/lib/actions/opportunity");

function makeFormData(overrides: Record<string, string> = {}): FormData {
  const fd = new FormData();
  fd.set("title", "Backend Intern");
  fd.set("organization", "Acme");
  fd.set("category", "INTERNSHIP");
  fd.set("status", "DISCOVERED");
  fd.set("deadlineTimezone", "Asia/Kolkata");
  for (const [key, value] of Object.entries(overrides)) {
    fd.set(key, value);
  }
  return fd;
}

describe("actions.failure-paths", () => {
  const originalDbUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = "mysql://localhost:3306/test";
  });

  afterEach(() => {
    if (originalDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDbUrl;
    }
  });

  it("rejects empty ID on update, status update, and delete without hitting DB", async () => {
    const updateRes = await updateOpportunityAction("   ", {}, makeFormData());
    expect(updateRes.error).toBe("Invalid opportunity ID.");
    expect(mockUpdate).not.toHaveBeenCalled();

    const statusRes = await updateOpportunityStatusAction("", "APPLIED");
    expect(statusRes).toEqual({ ok: false, error: "Invalid opportunity ID." });
    expect(mockUpdate).not.toHaveBeenCalled();

    const deleteRes = await deleteOpportunityAction("  ");
    expect(deleteRes).toEqual({ ok: false, error: "Invalid opportunity ID." });
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("returns field error on P2002 unique sourceUrl conflict", async () => {
    mockCreate.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "6.19.3",
      }),
    );

    const res = await createOpportunityAction(
      {},
      makeFormData({ sourceUrl: "https://example.com/dup" }),
    );
    expect(res.error).toContain("Source URL already exists");
    expect(res.fieldErrors?.sourceUrl).toBeDefined();
  });

  it("never throws raw DB errors from status update or delete", async () => {
    mockUpdate.mockRejectedValueOnce(new Error("DB connection refused"));
    const statusRes = await updateOpportunityStatusAction("clx123", "APPLIED");
    expect(statusRes).toEqual({ ok: false, error: "Could not update status." });

    mockDelete.mockRejectedValueOnce(new Error("Record missing"));
    const deleteRes = await deleteOpportunityAction("clx123");
    expect(deleteRes).toEqual({ ok: false, error: "Failed to delete opportunity." });
  });
});
