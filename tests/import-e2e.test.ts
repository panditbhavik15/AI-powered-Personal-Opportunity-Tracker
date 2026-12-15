// End-to-end tests for the import Server Action.
// Only global fetch is mocked (page fetch + model call). The real fetcher,
// provider adapter, extractor, and review builder run.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:dns/promises", () => ({
  lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]),
}));

const mockFindFirst = vi.fn();
const mockCreate = vi.fn();
vi.mock("@/lib/db", () => ({
  db: { opportunity: { findFirst: mockFindFirst, create: mockCreate } },
}));

const mockRequireUserId = vi.fn();
vi.mock("@/lib/auth", () => ({ requireUserId: mockRequireUserId }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const { startImportAction } = await import("@/lib/actions/import");
const { resetRateLimit } = await import("@/lib/rate-limit");

const USER_ID = "user-1";
const SOURCE_URL = "https://example.com/careers/frontend-intern";
const PAGE_HTML =
  "<html><body><h1>Frontend Engineering Intern</h1><p>Acme Labs is hiring in Bengaluru. Apply by 20 Dec 2026, 11:59 pm IST. Final-year students. Resume required. Stipend INR 30,000 per month.</p></body></html>";

function field(value: unknown, evidence: string | null, confidence: "high" | "medium" | "low") {
  return { value, evidence, confidence };
}

function modelAnswer() {
  return {
    title: field("Frontend Engineering Intern", "Frontend Engineering Intern", "high"),
    organization: field("Acme Labs", "Acme Labs is hiring", "high"),
    category: field("INTERNSHIP", "Intern", "medium"),
    deadline: field("2026-12-20T23:59", "Apply by 20 Dec 2026, 11:59 pm IST", "high"),
    deadlineTimezone: field("Asia/Kolkata", "IST", "high"),
    eligibility: field("Final-year students", "Final-year students", "high"),
    requiredDocuments: field(["Resume"], "Resume required", "high"),
    stipendOrPrize: field("INR 30,000 per month", "Stipend INR 30,000 per month", "high"),
    location: field("Bengaluru", "Bengaluru", "medium"),
    isRemote: field(false, "Bengaluru", "low"),
  };
}

function chatResponse(content: string) {
  return new Response(
    JSON.stringify({
      model: "test-model",
      choices: [{ message: { content } }],
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

function pageResponse(body = PAGE_HTML) {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function draftForm(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) fd.set(key, value);
  return fd;
}

type FetchMock = ReturnType<typeof vi.fn>;

function stubFetch(handler: (url: string, init?: RequestInit) => Promise<Response>): FetchMock {
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init),
  );
  vi.stubGlobal("fetch", mock as unknown as typeof fetch);
  return mock;
}

function isChatCall(url: string): boolean {
  return url.includes("/chat/completions");
}

describe("import flow with mocked fetch and model", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AI_EXTRACTION_ENABLED = "true";
    process.env.GEMINI_API_KEY = "test-key";
    process.env.AI_MODEL = "test-model";
    delete process.env.AI_PROVIDER_BASE_URL;
    resetRateLimit(`ai-import:${USER_ID}`);
    mockRequireUserId.mockResolvedValue(USER_ID);
    mockFindFirst.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.AI_EXTRACTION_ENABLED;
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_MODEL;
  });

  it("pre-fills fields, quotes, and confidence from valid model JSON", async () => {
    let chatCalls = 0;
    const fetchMock = stubFetch(async (url) => {
      if (url.endsWith("/robots.txt")) return new Response("missing", { status: 404 });
      if (isChatCall(url)) {
        chatCalls += 1;
        expect(url).toContain("/chat/completions");
        return chatResponse(JSON.stringify(modelAnswer()));
      }
      return pageResponse();
    });

    const result = await startImportAction({}, draftForm({ sourceUrl: SOURCE_URL }));

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toBeUndefined();
    expect(result.notice).toBeUndefined();
    expect(result.values).toMatchObject({
      sourceUrl: SOURCE_URL,
      sourceText: "",
      title: "Frontend Engineering Intern",
      organization: "Acme Labs",
      category: "INTERNSHIP",
      deadline: "2026-12-20T23:59",
      deadlineTimezone: "Asia/Kolkata",
      location: "Bengaluru",
      isRemote: false,
      stipendOrPrize: "INR 30,000 per month",
      eligibility: "Final-year students",
      requiredDocuments: "Resume",
    });
    expect(result.review?.modelName).toBe("test-model");
    expect(result.review?.fields.title).toEqual({
      status: "extracted",
      evidence: "Frontend Engineering Intern",
      confidence: "high",
    });
    // A low-confidence field is flagged with its quote and confidence.
    expect(result.review?.fields.isRemote).toMatchObject({
      status: "needs check",
      confidence: "low",
      evidence: "Bengaluru",
    });
    expect(chatCalls).toBe(1);
    expect(fetchMock).toHaveBeenCalled();
    // Nothing is saved until the user submits the review form.
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to the manual form when the page fetch times out", async () => {
    const fetchMock = stubFetch(async (url) => {
      if (url.endsWith("/robots.txt")) return new Response("missing", { status: 404 });
      const error = new Error("aborted");
      error.name = "TimeoutError";
      throw error;
    });

    const result = await startImportAction({}, draftForm({ sourceUrl: SOURCE_URL }));

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toBe("The page took too long to load.");
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(result.review).toBeUndefined();
    expect(fetchMock.mock.calls.some(([url]) => isChatCall(String(url)))).toBe(false);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to the manual form when the model times out", async () => {
    stubFetch(async (url) => {
      if (url.endsWith("/robots.txt")) return new Response("missing", { status: 404 });
      if (isChatCall(url)) {
        const error = new Error("aborted");
        error.name = "TimeoutError";
        throw error;
      }
      return pageResponse();
    });

    const result = await startImportAction({}, draftForm({ sourceUrl: SOURCE_URL }));

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toBe("The model took too long to answer.");
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(result.review).toBeUndefined();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to the manual form when the model JSON is malformed", async () => {
    let chatCalls = 0;
    stubFetch(async (url) => {
      if (url.endsWith("/robots.txt")) return new Response("missing", { status: 404 });
      if (isChatCall(url)) {
        chatCalls += 1;
        return chatResponse("this is not JSON {");
      }
      return pageResponse();
    });

    const result = await startImportAction({}, draftForm({ sourceUrl: SOURCE_URL }));

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toBe("The model answer was not valid JSON.");
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(result.review).toBeUndefined();
    // One retry, then stop.
    expect(chatCalls).toBe(2);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to the manual form when the model JSON has the wrong shape", async () => {
    let chatCalls = 0;
    stubFetch(async (url) => {
      if (url.endsWith("/robots.txt")) return new Response("missing", { status: 404 });
      if (isChatCall(url)) {
        chatCalls += 1;
        return chatResponse(JSON.stringify({ title: "No evidence object" }));
      }
      return pageResponse();
    });

    const result = await startImportAction({}, draftForm({ sourceUrl: SOURCE_URL }));

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toBe("The model answer did not match the required schema.");
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(result.review).toBeUndefined();
    expect(chatCalls).toBe(2);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects an invalid URL without fetching or throwing", async () => {
    const fetchMock = stubFetch(async () => pageResponse());

    for (const badUrl of ["ftp://example.com/role", "javascript:alert(1)", "not a url"]) {
      const result = await startImportAction({}, draftForm({ sourceUrl: badUrl }));
      expect(result.fieldErrors?.sourceUrl, badUrl).toBeDefined();
      expect(result.review, badUrl).toBeUndefined();
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("uses pasted text alone when no URL is given", async () => {
    const fetchMock = stubFetch(async (url) => {
      if (isChatCall(url)) return chatResponse(JSON.stringify(modelAnswer()));
      throw new Error("page fetch must not run without a URL");
    });

    const pasted = "Frontend Engineering Intern at Acme Labs. Apply by 20 Dec 2026, 11:59 pm IST.";
    const result = await startImportAction({}, draftForm({ sourceText: pasted }));

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toBeUndefined();
    expect(result.values?.title).toBe("Frontend Engineering Intern");
    expect(result.values?.sourceText).toBe(pasted);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(isChatCall(String(fetchMock.mock.calls[0][0]))).toBe(true);
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
