import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {
    opportunity: {
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const { startImportAction } = await import("@/lib/actions/import");

describe("import handoff (POST Server Action)", () => {
  it("returns values for a URL only", async () => {
    const fd = new FormData();
    fd.set("sourceUrl", "https://example.com/role");
    const result = await startImportAction({}, fd);
    expect(result.error).toBeUndefined();
    expect(result.values).toEqual({
      sourceUrl: "https://example.com/role",
      sourceText: "",
    });
  });

  it("returns trimmed values for raw text only", async () => {
    const fd = new FormData();
    fd.set("sourceText", "  deadline: 2027-01-01  ");
    const result = await startImportAction({}, fd);
    expect(result.values).toEqual({
      sourceUrl: "",
      sourceText: "deadline: 2027-01-01",
    });
  });

  it("rejects a non-http URL", async () => {
    const fd = new FormData();
    fd.set("sourceUrl", "javascript:alert(1)");
    const result = await startImportAction({}, fd);
    expect(result.fieldErrors?.sourceUrl).toBeDefined();
    expect(result.values?.sourceUrl).toBe("javascript:alert(1)");
  });

  it("rejects when both fields are empty", async () => {
    const fd = new FormData();
    const result = await startImportAction({}, fd);
    expect(result.fieldErrors?.sourceText).toBeDefined();
  });

  it("rejects pasted text over the limit", async () => {
    const fd = new FormData();
    fd.set("sourceText", "a".repeat(20001));
    const result = await startImportAction({}, fd);
    expect(result.fieldErrors?.sourceText).toBeDefined();
  });

  it("does not put pasted text in a URL", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const source = fs.readFileSync(
      path.resolve(process.cwd(), "app/opportunities/import/page.tsx"),
      "utf8",
    );
    expect(source).not.toMatch(/method="GET"/i);
    expect(source).toContain("ImportForm");
  });
});

describe("import form renders", () => {
  it("renders the draft form without a GET method", async () => {
    const React = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { ImportForm } = await import("@/components/import-form");
    const html = renderToStaticMarkup(React.createElement(ImportForm));
    expect(html).not.toMatch(/method="GET"/i);
    expect(html).toContain("Continue to review form");
  });
});
