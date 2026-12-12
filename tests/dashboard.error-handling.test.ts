import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockGroupBy = vi.fn();
const mockFindMany = vi.fn();
const mockCount = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    opportunity: {
      groupBy: mockGroupBy,
      findMany: mockFindMany,
      count: mockCount,
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  readSession: vi.fn().mockResolvedValue({ userId: "test-user", email: "t@t.com" }),
  requireUserId: vi.fn().mockResolvedValue("test-user"),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const { default: DashboardPage } = await import("@/app/page");
const { ErrorFallback } = await import("@/components/error-fallback");

describe("dashboard.error-handling", () => {
  const originalDbUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    if (originalDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDbUrl;
    }
    vi.restoreAllMocks();
  });

  it("renders setup banner and dashboard without calling Prisma when DATABASE_URL is unset", async () => {
    delete process.env.DATABASE_URL;

    const element = await DashboardPage();
    const html = renderToStaticMarkup(element);
    expect(mockGroupBy).not.toHaveBeenCalled();
    expect(html).toContain("Database not connected yet");
    expect(html).toContain("Dashboard");
    expect(html).toContain("No opportunities yet");
  });

  it("throws a safe database failure message when DATABASE_URL is set", async () => {
    process.env.DATABASE_URL = "postgresql://localhost:5432/test";
    mockGroupBy.mockRejectedValueOnce(new Error("P1001: Can't reach database server"));

    await expect(DashboardPage()).rejects.toThrow(
      "Unable to load dashboard data from the database.",
    );
  });

  it("renders the empty state when the database returns 0 opportunities", async () => {
    process.env.DATABASE_URL = "postgresql://localhost:5432/test";
    mockGroupBy.mockResolvedValueOnce([]);
    mockFindMany.mockResolvedValueOnce([]);
    mockCount.mockResolvedValueOnce(0);

    const element = await DashboardPage();
    const html = renderToStaticMarkup(element);
    expect(html).toContain("No opportunities yet");
    expect(html).toContain("Import your first one from a link");
    expect(html).not.toContain("Database not connected yet");
  });

  it("renders ErrorFallback with Try again button", () => {
    const html = renderToStaticMarkup(
      React.createElement(ErrorFallback, {
        title: "Could not load dashboard",
        error: new Error("test"),
        reset: () => {},
      }),
    );
    expect(html).toContain("Could not load dashboard");
    expect(html).toContain("Try again");
    expect(html).toContain("Back to Dashboard");
  });
});
