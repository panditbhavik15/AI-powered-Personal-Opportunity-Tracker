import { beforeEach, describe, expect, it, vi } from "vitest";

const mockFindFirst = vi.fn();
const mockCreate = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    opportunity: {
      findFirst: mockFindFirst,
      create: mockCreate,
    },
  },
}));

const mockRequireUserId = vi.fn();
vi.mock("@/lib/auth", () => ({ requireUserId: mockRequireUserId }));

const mockFetchPage = vi.fn();
vi.mock("@/lib/ai/fetch-page", () => ({ fetchPage: mockFetchPage }));

const mockExtractOpportunity = vi.fn();
vi.mock("@/lib/ai/extract-opportunity", () => ({
  extractOpportunity: mockExtractOpportunity,
}));

const { batchImportAction } = await import("@/lib/actions/batch-import");
const { parseBatchUrls, MAX_BATCH_IMPORT_URLS, BATCH_AI_OFF_NOTE } =
  await import("@/lib/ai/batch-import");
const { AI_KEY_MISSING_NOTE } = await import("@/lib/ai/import-review");
const { checkRateLimit, resetAllRateLimits } = await import("@/lib/rate-limit");

import type {
  ExtractedFields,
  ExtractionField,
  FieldEvidence,
} from "@/lib/ai/extract-opportunity";

const USER_ID = "user-1";
const MODEL = "test-model";
const TEST_ENV = {
  NODE_ENV: "test",
  AI_EXTRACTION_ENABLED: "true",
  GEMINI_API_KEY: "test-key",
  AI_MODEL: MODEL,
} as NodeJS.ProcessEnv;

const URL_A = "https://example.com/a";
const URL_B = "https://example.com/b";
const URL_C = "https://example.com/c";

function fields(title = "Frontend Intern"): ExtractedFields {
  return {
    title,
    organization: "Acme Labs",
    category: "INTERNSHIP",
    deadline: "2026-12-20T23:59",
    deadlineTimezone: "Asia/Kolkata",
    eligibility: "Final-year students",
    requiredDocuments: ["Resume"],
    stipendOrPrize: "INR 30,000 per month",
    location: "Bengaluru",
    isRemote: false,
  };
}

function evidence(): Partial<Record<ExtractionField, FieldEvidence>> {
  return {
    title: { quote: "Frontend Intern", confidence: "high" },
    organization: { quote: "Acme Labs", confidence: "high" },
    category: { quote: "Internship", confidence: "high" },
    deadline: { quote: "Apply by 20 Dec 2026", confidence: "high" },
    deadlineTimezone: { quote: "IST", confidence: "high" },
    eligibility: { quote: "Final-year students", confidence: "medium" },
    requiredDocuments: { quote: "Resume required", confidence: "high" },
    stipendOrPrize: { quote: "INR 30,000 per month", confidence: "high" },
    location: { quote: "Bengaluru", confidence: "high" },
    isRemote: { quote: "On-site", confidence: "high" },
  };
}

function extractionOk(title = "Frontend Intern") {
  return {
    ok: true as const,
    fields: fields(title),
    evidence: evidence(),
    droppedFields: [],
    model: MODEL,
  };
}

function pageOk(text: string) {
  return {
    ok: true as const,
    text,
    contentType: "text/html",
    finalUrl: "https://example.com/",
    truncated: false,
  };
}

function form(urls: string): FormData {
  const data = new FormData();
  data.set("urls", urls);
  return data;
}

describe("parseBatchUrls", () => {
  it("splits whitespace, keeps order, flags invalid and repeated links", () => {
    const parsed = parseBatchUrls(
      ` ${URL_A}\nftp://bad.example\n${URL_B} ${URL_A} `,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.entries).toHaveLength(4);
    expect(parsed.entries[0]).toEqual({ url: URL_A, valid: true });
    expect(parsed.entries[1]).toMatchObject({ url: "ftp://bad.example", valid: false });
    expect(parsed.entries[3]).toMatchObject({ url: URL_A, valid: true, duplicateOf: 0 });
  });

  it("rejects empty input and more than five links", () => {
    expect(parseBatchUrls("   ")).toEqual({
      ok: false,
      error: "Add at least one link.",
    });
    const six = Array.from({ length: MAX_BATCH_IMPORT_URLS + 1 }, (_, i) =>
      `https://example.com/${i}`,
    ).join("\n");
    expect(parseBatchUrls(six)).toEqual({
      ok: false,
      error: "Add up to 5 links at a time.",
    });
  });
});

describe("batchImportAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAllRateLimits();
    mockRequireUserId.mockResolvedValue(USER_ID);
    mockFindFirst.mockResolvedValue(null);
    mockFetchPage.mockResolvedValue(pageOk("Page text"));
    mockExtractOpportunity.mockResolvedValue(extractionOk());
  });

  it("rejects more than five links before calling auth or providers", async () => {
    const result = await batchImportAction(
      {},
      form(Array.from({ length: 6 }, (_, i) => `https://example.com/${i}`).join("\n")),
      TEST_ENV,
    );
    expect(result.error).toBe("Add up to 5 links at a time.");
    expect(mockRequireUserId).not.toHaveBeenCalled();
    expect(mockFetchPage).not.toHaveBeenCalled();
  });

  it("requires a signed-in user", async () => {
    mockRequireUserId.mockRejectedValue(new Error("UNAUTHENTICATED"));
    const result = await batchImportAction({}, form(URL_A), TEST_ENV);
    expect(result.error).toBe("Please sign in to continue.");
    expect(mockFetchPage).not.toHaveBeenCalled();
  });

  it("returns a manual queue when AI is off and never fetches or saves", async () => {
    const result = await batchImportAction(
      {},
      form(`${URL_A}\nnot-a-url\n${URL_A}\n${URL_B}`),
      { NODE_ENV: "test" } as NodeJS.ProcessEnv,
    );
    expect(result.notice).toBe(BATCH_AI_OFF_NOTE);
    expect(result.items).toHaveLength(4);
    expect(result.items?.[0]).toMatchObject({
      status: "manual",
      values: { sourceUrl: URL_A, sourceText: "" },
    });
    expect(result.items?.[1]).toMatchObject({ status: "invalid" });
    expect(result.items?.[2]).toMatchObject({ status: "duplicate", duplicateOf: 0 });
    expect(result.items?.[3]).toMatchObject({ status: "manual" });
    expect(mockFetchPage).not.toHaveBeenCalled();
    expect(mockExtractOpportunity).not.toHaveBeenCalled();
    expect(mockFindFirst).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("shows the missing-key notice instead of fetching when no key is set", async () => {
    const result = await batchImportAction({}, form(URL_A), {
      NODE_ENV: "test",
      AI_EXTRACTION_ENABLED: "true",
    } as NodeJS.ProcessEnv);
    expect(result.notice).toBe(AI_KEY_MISSING_NOTE);
    expect(result.items?.[0].status).toBe("manual");
    expect(mockFetchPage).not.toHaveBeenCalled();
  });

  it("processes links strictly one by one and returns ready review items without saving", async () => {
    const fetchOrder: string[] = [];
    const extractOrder: string[] = [];
    mockFetchPage.mockImplementation(async (url: string) => {
      fetchOrder.push(url);
      return pageOk(`Page for ${url}`);
    });
    mockExtractOpportunity.mockImplementation(async (text: string) => {
      extractOrder.push(text);
      return extractionOk(`Role at ${text}`);
    });

    const result = await batchImportAction({}, form(`${URL_A}\n${URL_B}\n${URL_C}`), TEST_ENV);

    expect(result.error).toBeUndefined();
    expect(result.items?.map((item) => item.status)).toEqual([
      "ready",
      "ready",
      "ready",
    ]);
    expect(fetchOrder).toEqual([URL_A, URL_B, URL_C]);
    expect(extractOrder).toEqual([
      `Page for ${URL_A}`,
      `Page for ${URL_B}`,
      `Page for ${URL_C}`,
    ]);
    expect(result.items?.[0]).toMatchObject({
      status: "ready",
      review: { modelName: MODEL },
      values: { sourceUrl: URL_A, title: "Role at Page for https://example.com/a" },
    });
    expect(result.items?.[0].values?.organization).toBe("Acme Labs");
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("skips existing duplicates and invalid links, and keeps going after failures", async () => {
    mockFindFirst.mockImplementation(async (args: { where: { sourceUrl: string } }) =>
      args.where.sourceUrl === URL_A ? { id: "existing-1" } : null,
    );
    mockFetchPage.mockImplementation(async (url: string) => {
      if (url === URL_B) {
        return {
          ok: false,
          reason: "timeout",
          message: "The page took too long to load.",
        };
      }
      return pageOk(`Page ${url}`);
    });
    mockExtractOpportunity.mockResolvedValueOnce({
      ok: false,
      reason: "schema-error",
      message: "The model answer did not match the required schema.",
      retried: true,
    });

    const result = await batchImportAction(
      {},
      form(`${URL_A}\nhttp://[bad\n${URL_B}\n${URL_C}`),
      TEST_ENV,
    );

    expect(result.items?.map((item) => item.status)).toEqual([
      "duplicate",
      "invalid",
      "manual",
      "manual",
    ]);
    expect(result.items?.[0]).toMatchObject({
      status: "duplicate",
      duplicateId: "existing-1",
    });
    expect(result.items?.[2].fallbackReason).toBe("The page took too long to load.");
    expect(result.items?.[3].fallbackReason).toBe(
      "The model answer did not match the required schema.",
    );
    // URL_A was skipped before fetch; URL_B and URL_C were still attempted.
    expect(mockFetchPage).toHaveBeenCalledTimes(2);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to manual review for links over the AI import rate limit", async () => {
    for (let i = 0; i < 5; i += 1) {
      checkRateLimit(`ai-import:${USER_ID}`, 5, 10 * 60 * 1000);
    }
    const result = await batchImportAction({}, form(URL_A), TEST_ENV);
    expect(result.items?.[0]).toMatchObject({ status: "manual" });
    expect(result.items?.[0].fallbackReason).toMatch(/Too many AI imports/);
    expect(mockFetchPage).not.toHaveBeenCalled();
  });
});
