// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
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

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const mockFetchPage = vi.fn();
vi.mock("@/lib/ai/fetch-page", () => ({ fetchPage: mockFetchPage }));

const mockExtractOpportunity = vi.fn();
vi.mock("@/lib/ai/extract-opportunity", () => ({
  extractOpportunity: mockExtractOpportunity,
}));

const { startImportAction } = await import("@/lib/actions/import");
const {
  buildImportReview,
  isAiExtractionEnabled,
  isAiKeyConfigured,
  AI_KEY_MISSING_NOTE,
} = await import("@/lib/ai/import-review");
const { resetRateLimit } = await import("@/lib/rate-limit");
const { OpportunityForm } = await import("@/components/opportunity-form");
const { default: ImportOpportunityPage } = await import(
  "@/app/opportunities/import/page"
);

import type { ExtractedFields, ExtractionField, FieldEvidence } from "@/lib/ai/extract-opportunity";

const USER_ID = "user-1";
const SOURCE_URL = "https://example.com/careers/frontend-intern";
const MODEL = "test-model";

const TEST_ENV = {
  NODE_ENV: "test",
  AI_EXTRACTION_ENABLED: "true",
  GEMINI_API_KEY: "test-key",
  AI_MODEL: MODEL,
} as NodeJS.ProcessEnv;

const PAGE_HTML =
  "<html><body><h1>Frontend Engineering Intern</h1><p>Acme Labs is hiring. Apply by 20 Dec 2026, 11:59 pm IST. Final-year students. Resume required.</p></body></html>";

function baseFields(): ExtractedFields {
  return {
    title: "Frontend Engineering Intern",
    organization: "Acme Labs",
    category: "INTERNSHIP",
    deadline: "2026-12-20T23:59",
    deadlineTimezone: "Asia/Kolkata",
    eligibility: "Final-year students",
    requiredDocuments: ["Resume"],
    stipendOrPrize: "INR 30,000 per month",
    location: "Bengaluru, India",
    isRemote: false,
  };
}

function baseEvidence(): Partial<Record<ExtractionField, FieldEvidence>> {
  return {
    title: { quote: "Frontend Engineering Intern", confidence: "high" },
    organization: { quote: "Acme Labs", confidence: "high" },
    category: { quote: "Internship", confidence: "high" },
    deadline: { quote: "Apply by 20 Dec 2026, 11:59 pm IST", confidence: "high" },
    deadlineTimezone: { quote: "IST", confidence: "high" },
    eligibility: { quote: "Final-year students", confidence: "medium" },
    requiredDocuments: { quote: "Resume required", confidence: "high" },
    stipendOrPrize: { quote: "INR 30,000 per month", confidence: "high" },
    location: { quote: "Bengaluru", confidence: "high" },
    isRemote: { quote: "On-site", confidence: "high" },
  };
}

function extractionSuccess(overrides?: {
  fields?: Partial<ExtractedFields>;
  evidence?: Partial<Record<ExtractionField, FieldEvidence>>;
  droppedFields?: ExtractionField[];
  model?: string;
}) {
  return {
    ok: true as const,
    fields: { ...baseFields(), ...(overrides?.fields ?? {}) },
    evidence: { ...baseEvidence(), ...(overrides?.evidence ?? {}) },
    droppedFields: overrides?.droppedFields ?? [],
    model: overrides?.model ?? MODEL,
  };
}

function draftForm(overrides: Record<string, string> = {}): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(overrides)) {
    fd.set(key, value);
  }
  return fd;
}

describe("AI import feature flag", () => {
  it("reads AI_EXTRACTION_ENABLED and defaults to off", () => {
    expect(isAiExtractionEnabled({} as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(
      isAiExtractionEnabled({ AI_EXTRACTION_ENABLED: "false" } as unknown as NodeJS.ProcessEnv),
    ).toBe(false);
    expect(
      isAiExtractionEnabled({ AI_EXTRACTION_ENABLED: "true" } as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
    expect(
      isAiExtractionEnabled({ AI_EXTRACTION_ENABLED: " TRUE " } as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
  });

  it("accepts either accepted model key as configured", () => {
    expect(isAiKeyConfigured({} as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(
      isAiKeyConfigured({ GEMINI_API_KEY: "  " } as unknown as NodeJS.ProcessEnv),
    ).toBe(false);
    expect(
      isAiKeyConfigured({ GEMINI_API_KEY: "key" } as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
    expect(
      isAiKeyConfigured({ AI_PROVIDER_API_KEY: "key" } as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
    expect(
      isAiKeyConfigured({
        AI_PROVIDER_API_KEY: "   ",
        GEMINI_API_KEY: "key",
      } as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
  });

  it("shows a quiet notice when no model key is configured and skips extraction", async () => {
    vi.clearAllMocks();

    const noKeyEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "test",
      AI_EXTRACTION_ENABLED: "true",
    };

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL, sourceText: "Pasted text" }),
      noKeyEnv,
    );

    expect(result.error).toBeUndefined();
    expect(result.notice).toBe(AI_KEY_MISSING_NOTE);
    expect(result.notice).not.toContain("GEMINI_API_KEY");
    expect(result.fallbackReason).toBeUndefined();
    expect(result.review).toBeUndefined();
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "Pasted text" });
    expect(mockFetchPage).not.toHaveBeenCalled();
    expect(mockExtractOpportunity).not.toHaveBeenCalled();
    expect(mockFindFirst).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("keeps the current manual handoff when the flag is off", async () => {
    vi.clearAllMocks();

    const flagOffEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "test",
      GEMINI_API_KEY: "test-key",
      AI_MODEL: MODEL,
    };

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      flagOffEnv,
    );

    expect(result.error).toBeUndefined();
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(result.review).toBeUndefined();
    expect(result.fallbackReason).toBeUndefined();
    expect(mockFetchPage).not.toHaveBeenCalled();
    expect(mockExtractOpportunity).not.toHaveBeenCalled();
    expect(mockFindFirst).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("validates input before it looks at the flag or calls the model", async () => {
    vi.clearAllMocks();

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: "javascript:alert(1)" }),
      TEST_ENV,
    );

    expect(result.fieldErrors?.sourceUrl).toBeDefined();
    expect(mockFetchPage).not.toHaveBeenCalled();
    expect(mockExtractOpportunity).not.toHaveBeenCalled();
  });
});

describe("AI import with the flag on", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimit(`ai-import:${USER_ID}`);
    mockRequireUserId.mockResolvedValue(USER_ID);
    mockFindFirst.mockResolvedValue(null);
    mockFetchPage.mockResolvedValue({
      ok: true,
      text: PAGE_HTML,
      contentType: "text/html",
      finalUrl: SOURCE_URL,
    });
    mockExtractOpportunity.mockResolvedValue(extractionSuccess());
  });

  it("prefills the form with per-field status and evidence and does not save", async () => {
    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      TEST_ENV,
    );

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toBeUndefined();
    expect(result.duplicateId).toBeUndefined();
    expect(result.values).toMatchObject({
      sourceUrl: SOURCE_URL,
      sourceText: "",
      title: "Frontend Engineering Intern",
      organization: "Acme Labs",
      category: "INTERNSHIP",
      deadline: "2026-12-20T23:59",
      deadlineTimezone: "Asia/Kolkata",
      eligibility: "Final-year students",
      requiredDocuments: "Resume",
      stipendOrPrize: "INR 30,000 per month",
      location: "Bengaluru, India",
      isRemote: false,
    });
    expect(result.review?.modelName).toBe(MODEL);
    expect(result.review?.fields.title).toEqual({
      status: "extracted",
      evidence: "Frontend Engineering Intern",
      confidence: "high",
    });
    expect(result.review?.fields.deadline?.evidence).toBe(
      "Apply by 20 Dec 2026, 11:59 pm IST",
    );

    expect(mockFetchPage).toHaveBeenCalledWith(SOURCE_URL);
    expect(mockExtractOpportunity).toHaveBeenCalledWith(
      expect.stringContaining("Frontend Engineering Intern"),
      expect.objectContaining({ env: expect.any(Object) }),
    );
    // No write path runs before the user submits the form.
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("marks low-confidence, empty, and dropped fields for the user", async () => {
    mockExtractOpportunity.mockResolvedValue(
      extractionSuccess({
        fields: {
          eligibility: "Final-year students",
          location: null,
          isRemote: null,
          stipendOrPrize: null,
        },
        evidence: {
          eligibility: { quote: "Final-year students", confidence: "low" },
        },
        droppedFields: ["stipendOrPrize"],
      }),
    );

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      TEST_ENV,
    );

    expect(result.review?.fields.eligibility?.status).toBe("needs check");
    expect(result.review?.fields.eligibility?.note).toContain("weak match");
    expect(result.review?.fields.location?.status).toBe("empty");
    expect(result.review?.fields.isRemote?.status).toBe("empty");
    expect(result.review?.fields.stipendOrPrize?.status).toBe("needs check");
    expect(result.review?.fields.stipendOrPrize?.note).toContain("no clear quote");
  });

  it("returns the existing id for a duplicate sourceUrl", async () => {
    mockFindFirst.mockResolvedValue({ id: "opp-existing" });

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      TEST_ENV,
    );

    expect(result.duplicateId).toBe("opp-existing");
    expect(result.duplicateUrl).toBe(SOURCE_URL);
    expect(result.values).toBeUndefined();
    expect(mockFetchPage).not.toHaveBeenCalled();
    expect(mockExtractOpportunity).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to the manual form when the fetch fails", async () => {
    mockFetchPage.mockResolvedValue({
      ok: false,
      reason: "timeout",
      message: "The page took too long to load.",
    });

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      TEST_ENV,
    );

    expect(result.error).toBeUndefined();
    expect(result.fallbackReason).toContain("The page took too long to load.");
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(result.review).toBeUndefined();
    expect(mockExtractOpportunity).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("uses pasted text when the fetch fails and text is given", async () => {
    mockFetchPage.mockResolvedValue({
      ok: false,
      reason: "unsupported-content-type",
      message: "Only HTML and plain text pages are supported.",
    });

    const result = await startImportAction(
      {},
      draftForm({
        sourceUrl: SOURCE_URL,
        sourceText: "Pasted text: Frontend Engineering Intern at Acme Labs",
      }),
      TEST_ENV,
    );

    expect(result.fallbackReason).toBeUndefined();
    expect(mockExtractOpportunity).toHaveBeenCalledWith(
      "Pasted text: Frontend Engineering Intern at Acme Labs",
      expect.objectContaining({ env: expect.any(Object) }),
    );
    expect(result.values?.title).toBe("Frontend Engineering Intern");
    expect(result.values?.sourceText).toBe(
      "Pasted text: Frontend Engineering Intern at Acme Labs",
    );
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to the manual form when the provider fails", async () => {
    mockExtractOpportunity.mockResolvedValue({
      ok: false,
      reason: "timeout",
      message: "The model took too long to answer.",
      retried: false,
    });

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      TEST_ENV,
    );

    expect(result.fallbackReason).toContain("The model took too long to answer.");
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(result.review).toBeUndefined();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("falls back to the manual form when the rate limit is reached", async () => {
    for (let i = 0; i < 5; i += 1) {
      const allowed = await startImportAction(
        {},
        draftForm({ sourceUrl: `${SOURCE_URL}?n=${i}` }),
        TEST_ENV,
      );
      expect(allowed.fallbackReason).toBeUndefined();
    }

    const blocked = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      TEST_ENV,
    );

    expect(blocked.fallbackReason).toContain("Too many AI imports");
    expect(blocked.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(mockFetchPage).toHaveBeenCalledTimes(5);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("asks an unauthenticated user to sign in", async () => {
    mockRequireUserId.mockRejectedValue(new Error("UNAUTHENTICATED"));

    const result = await startImportAction(
      {},
      draftForm({ sourceUrl: SOURCE_URL }),
      TEST_ENV,
    );

    expect(result.error).toBe("Please sign in to continue.");
    expect(result.values).toEqual({ sourceUrl: SOURCE_URL, sourceText: "" });
    expect(mockFetchPage).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });
});

describe("buildImportReview", () => {
  function reviewWith(overrides: {
    fields?: Partial<ExtractedFields>;
    evidence?: Partial<Record<ExtractionField, FieldEvidence>>;
    droppedFields?: ExtractionField[];
  }) {
    return buildImportReview({
      fields: { ...baseFields(), ...(overrides.fields ?? {}) },
      evidence: { ...baseEvidence(), ...(overrides.evidence ?? {}) },
      droppedFields: overrides.droppedFields ?? [],
      model: MODEL,
      sourceUrl: SOURCE_URL,
      sourceText: "",
    });
  }

  it("sets a status and evidence for every form field", () => {
    const review = reviewWith({});
    expect(review.modelName).toBe(MODEL);
    expect(Object.keys(review.fields).sort()).toEqual(
      [
        "category",
        "deadline",
        "deadlineTimezone",
        "eligibility",
        "isRemote",
        "location",
        "organization",
        "requiredDocuments",
        "stipendOrPrize",
        "title",
      ].sort(),
    );
    for (const item of Object.values(review.fields)) {
      expect(item?.status).toBe("extracted");
      expect(item?.evidence).toBeTruthy();
    }
    expect(review.values.sourceUrl).toBe(SOURCE_URL);
  });

  it("marks a date-only deadline as needs check and sets 23:59", () => {
    const review = reviewWith({ fields: { deadline: "2026-12-20" } });
    expect(review.values.deadline).toBe("2026-12-20T23:59");
    expect(review.fields.deadline?.status).toBe("needs check");
    expect(review.fields.deadline?.note).toContain("23:59");
    expect(review.fields.deadline?.evidence).toContain("20 Dec 2026");
  });

  it("clears an invalid deadline and marks it needs check", () => {
    const review = reviewWith({ fields: { deadline: "not-a-date" } });
    expect(review.values.deadline).toBe("");
    expect(review.fields.deadline?.status).toBe("needs check");
    expect(review.fields.deadline?.note).toContain("did not pass the form checks");
  });

  it("validates values with the manual form schema and clears bad values", () => {
    const review = reviewWith({
      fields: {
        category: "SCHOLARSHIP" as unknown as ExtractedFields["category"],
      },
    });
    expect(review.values.category).toBe("INTERNSHIP");
    expect(review.fields.category?.status).toBe("needs check");
    expect(review.fields.category?.note).toContain("did not pass the form checks");
  });

  it("marks fields with no evidence or value as empty", () => {
    const review = reviewWith({
      fields: {
        title: null,
        organization: null,
        eligibility: null,
        requiredDocuments: [],
        stipendOrPrize: null,
        location: null,
        isRemote: null,
      },
    });
    expect(review.fields.title?.status).toBe("empty");
    expect(review.fields.organization?.status).toBe("empty");
    expect(review.fields.eligibility?.status).toBe("empty");
    expect(review.fields.requiredDocuments?.status).toBe("empty");
    expect(review.fields.stipendOrPrize?.status).toBe("empty");
    expect(review.fields.location?.status).toBe("empty");
    expect(review.fields.isRemote?.status).toBe("empty");
    expect(review.values.requiredDocuments).toBe("");
    expect(review.values.isRemote).toBe(false);
  });

  it("marks the default timezone as empty when the page gave no zone", () => {
    const evidence = { ...baseEvidence() };
    delete evidence.deadlineTimezone;
    const review = buildImportReview({
      fields: { ...baseFields(), deadlineTimezone: "Asia/Kolkata" },
      evidence,
      droppedFields: [],
      model: MODEL,
      sourceUrl: SOURCE_URL,
      sourceText: "",
    });
    expect(review.values.deadlineTimezone).toBe("Asia/Kolkata");
    expect(review.fields.deadlineTimezone?.status).toBe("empty");
  });

  it("flags an impossible ISO date that the extraction step passed through", () => {
    // The extraction step only checks the format, so 2026-02-30 reaches the
    // review. The review must clear it and mark it needs check.
    const review = reviewWith({ fields: { deadline: "2026-02-30" } });
    expect(review.values.deadline).toBe("");
    expect(review.fields.deadline?.status).toBe("needs check");
    expect(review.fields.deadline?.note).toContain("did not pass the form checks");
  });
});

describe("import review UI", () => {
  it("shows status markers and evidence under fields", () => {
    const html = renderToStaticMarkup(
      React.createElement(OpportunityForm, {
        action: async () => ({}),
        submitLabel: "Create Opportunity",
        cancelHref: "/opportunities/import",
        initialValues: { title: "Frontend Engineering Intern" },
        fieldReviews: {
          title: {
            status: "extracted",
            evidence: "Frontend Engineering Intern",
            confidence: "high",
          },
          deadline: {
            status: "needs check",
            evidence: "Apply by 20 Dec 2026",
            confidence: "medium",
            note: "The page gives a date but no time. The time is set to 23:59. Check it.",
          },
          location: { status: "empty" },
        },
      }),
    );
    expect(html).toContain("Extracted");
    expect(html).toContain("Needs check");
    expect(html).toContain("No value found");
    expect(html).toContain("Frontend Engineering Intern");
    expect(html).toContain("The time is set to 23:59. Check it.");
    // The model confidence level shows next to the status and quote.
    expect(html).toContain("Confidence: High");
    expect(html).toContain("Confidence: Medium");
    // A field with no confidence level shows no confidence badge.
    expect(html.match(/Confidence:/g)?.length).toBe(2);
  });

  it("shows the privacy note on the import page when AI is enabled", () => {
    const previous = process.env.AI_EXTRACTION_ENABLED;
    process.env.AI_EXTRACTION_ENABLED = "true";
    try {
      const html = renderToStaticMarkup(React.createElement(ImportOpportunityPage));
      expect(html).toContain("AI extraction is enabled");
      expect(html).toContain("We send only the page text to the model.");
    } finally {
      if (previous === undefined) delete process.env.AI_EXTRACTION_ENABLED;
      else process.env.AI_EXTRACTION_ENABLED = previous;
    }
  });

  it("keeps the old note on the import page when AI is off", () => {
    const previous = process.env.AI_EXTRACTION_ENABLED;
    delete process.env.AI_EXTRACTION_ENABLED;
    try {
      const html = renderToStaticMarkup(React.createElement(ImportOpportunityPage));
      expect(html).toContain("AI extraction is not enabled yet");
      expect(html).not.toContain("We send only the page text to the model.");
    } finally {
      if (previous === undefined) delete process.env.AI_EXTRACTION_ENABLED;
      else process.env.AI_EXTRACTION_ENABLED = previous;
    }
  });

  it("uses the existing createOpportunity action as the only save path", () => {
    const actionSource = fs.readFileSync(
      path.resolve(process.cwd(), "lib/actions/import.ts"),
      "utf8",
    );
    expect(actionSource).not.toMatch(/\.create\s*\(/);
    expect(actionSource).not.toMatch(/\.update\s*\(/);
    const formSource = fs.readFileSync(
      path.resolve(process.cwd(), "components/import-form.tsx"),
      "utf8",
    );
    expect(formSource).toContain("createOpportunityAction");
  });
});
