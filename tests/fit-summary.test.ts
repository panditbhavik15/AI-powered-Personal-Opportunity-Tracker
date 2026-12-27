import { describe, expect, it, vi } from "vitest";

import {
  buildFitSummaryUserPrompt,
  computeFitSummaryCacheKey,
  fitSummarySchema,
  generateFitSummary,
  type FitSummaryOpportunity,
} from "@/lib/ai/fit-summary";
import type { FitResult } from "@/lib/fit-score";
import type { IntelligenceProfile } from "@/lib/profile";
import type { ProviderRequest, ProviderResponse } from "@/lib/ai/provider";

function profile(overrides: Partial<IntelligenceProfile> = {}): IntelligenceProfile {
  return {
    skills: ["React", "TypeScript"],
    interests: ["Frontend"],
    graduationYear: 2027,
    degree: "B.Tech Computer Science",
    college: "Example Institute",
    cgpa: 8.6,
    location: "Bengaluru",
    remotePreference: "ANY",
    careerGoals: "Frontend engineer",
    preferredCategories: ["INTERNSHIP"],
    resumeUrl: "https://example.com/private-resume.pdf",
    portfolioUrl: "https://portfolio.example",
    ...overrides,
  };
}

function opportunity(
  overrides: Partial<FitSummaryOpportunity> = {},
): FitSummaryOpportunity {
  return {
    id: "opp-1",
    title: "Frontend Engineering Intern",
    organization: "Acme Labs",
    category: "INTERNSHIP",
    deadline: new Date("2026-12-20T18:29:00.000Z"),
    deadlineTimezone: "Asia/Kolkata",
    location: "Bengaluru",
    isRemote: false,
    stipendOrPrize: "INR 30,000 per month",
    eligibility: "Final-year students",
    requiredDocuments: ["Resume"],
    requiredSkills: ["React"],
    notes: null,
    sourceText: "Frontend internship at Acme Labs.",
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    ...overrides,
  };
}

const FIT: FitResult = {
  score: 80,
  reasons: ["Your skills match this opportunity: React, TypeScript."],
};

function response(content: string, model = "test-model"): ProviderResponse {
  return { content, model };
}

describe("fit summary schema and cache key", () => {
  it("accepts only a single non-empty summary string", () => {
    expect(fitSummarySchema.safeParse({ summary: "A short fit note." }).success).toBe(
      true,
    );
    expect(fitSummarySchema.safeParse({ summary: "  " }).success).toBe(false);
    expect(
      fitSummarySchema.safeParse({ summary: "ok", extra: true }).success,
    ).toBe(false);
  });

  it("keys on the profile, opportunity input fields, and prompt version", () => {
    const base = computeFitSummaryCacheKey(profile(), opportunity());
    expect(computeFitSummaryCacheKey(profile(), opportunity())).toBe(base);
    expect(
      computeFitSummaryCacheKey(profile({ skills: ["React", "Go"] }), opportunity()),
    ).not.toBe(base);
    expect(
      computeFitSummaryCacheKey(profile(), opportunity({ title: "Backend Intern" })),
    ).not.toBe(base);
    expect(
      computeFitSummaryCacheKey(profile(), opportunity({ notes: "Updated note" })),
    ).not.toBe(base);
  });

  it("ignores updatedAt so saving a summary does not invalidate itself", () => {
    const before = computeFitSummaryCacheKey(
      profile(),
      opportunity({ updatedAt: new Date("2026-12-01T00:00:00.000Z") }),
    );
    const after = computeFitSummaryCacheKey(
      profile(),
      opportunity({ updatedAt: new Date("2026-12-02T00:00:00.000Z") }),
    );
    expect(after).toBe(before);
  });

  it("does not send resume or portfolio URLs to the model", () => {
    const prompt = buildFitSummaryUserPrompt(profile(), opportunity(), FIT);
    expect(prompt).toContain("Frontend Engineering Intern");
    expect(prompt).toContain("Your skills match this opportunity");
    expect(prompt).not.toContain("private-resume.pdf");
    expect(prompt).not.toContain("portfolio.example");
  });
});

describe("generateFitSummary", () => {
  const env = { NODE_ENV: "test" } as NodeJS.ProcessEnv;

  it("refuses to call the model when the profile is empty", async () => {
    const complete = vi.fn();
    const result = await generateFitSummary(
      profile({
        skills: [],
        interests: [],
        graduationYear: null,
        degree: null,
        college: null,
        cgpa: null,
        location: null,
        remotePreference: "ANY",
        careerGoals: null,
        preferredCategories: [],
      }),
      opportunity(),
      null,
      { env, complete, log: () => undefined },
    );
    expect(result).toMatchObject({ ok: false, reason: "empty-profile" });
    expect(complete).not.toHaveBeenCalled();
  });

  it("returns a validated summary and uses native JSON schema output when enabled", async () => {
    const complete = vi.fn(async (_request: ProviderRequest): Promise<ProviderResponse> =>
      response('{"summary":"Your React work matches this frontend internship."}'),
    );
    const result = await generateFitSummary(profile(), opportunity(), FIT, {
      env: { ...env, AI_STRUCTURED_OUTPUT: "true" },
      complete,
      log: () => undefined,
    });
    expect(result).toMatchObject({
      ok: true,
      summary: "Your React work matches this frontend internship.",
      model: "test-model",
    });
    const request = complete.mock.calls[0][0] as ProviderRequest;
    expect(request.responseFormat).toMatchObject({
      type: "json_schema",
      json_schema: { name: "fit_summary", strict: true },
    });
    expect(request.responseFormat?.type === "json_schema").toBe(true);
  });

  it("retries once on invalid JSON and then succeeds", async () => {
    const complete = vi
      .fn<() => Promise<ProviderResponse>>()
      .mockResolvedValueOnce(response("not json"))
      .mockResolvedValueOnce(response('{"summary":"Second answer fits."}'));
    const result = await generateFitSummary(profile(), opportunity(), FIT, {
      env,
      complete,
      log: () => undefined,
    });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: true, summary: "Second answer fits." });
  });

  it("does not retry provider failures", async () => {
    const complete = vi.fn(async (): Promise<ProviderResponse> => {
      const error = new Error("timeout");
      error.name = "ProviderError";
      throw error;
    });
    const result = await generateFitSummary(profile(), opportunity(), FIT, {
      env,
      complete,
      log: () => undefined,
    });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: false, reason: "network-error" });
  });
});
