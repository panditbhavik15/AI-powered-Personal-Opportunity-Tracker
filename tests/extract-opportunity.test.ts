import { describe, expect, it, vi } from "vitest";

import {
  extractOpportunity,
  extractedOpportunitySchema,
  passesOpportunitySchema,
  type ExtractionLogEvent,
} from "@/lib/ai/extract-opportunity";
import { ProviderError, type ProviderRequest, type ProviderResponse } from "@/lib/ai/provider";

function field(value: unknown, evidence: string | null = "quote", confidence = "high") {
  return { value, evidence, confidence };
}

function validAnswer() {
  return {
    title: field("Frontend Engineering Intern", "Frontend Engineering Intern"),
    organization: field("Acme Labs", "Acme Labs"),
    category: field("INTERNSHIP", "Internship"),
    deadline: field("2026-12-20T23:59", "Apply by 20 Dec 2026, 11:59 pm IST"),
    deadlineTimezone: field("Asia/Kolkata", "IST"),
    eligibility: field("Final-year students", "Final-year students in CS"),
    requiredDocuments: field(["Resume", "Transcript"], "Resume and transcript"),
    stipendOrPrize: field("INR 30,000 per month", "Stipend: INR 30,000 per month"),
    location: field("Bengaluru, India", "Bengaluru"),
    isRemote: field(false, "On-site"),
  };
}

const PAGE_TEXT = "Frontend Engineering Intern at Acme Labs, Bengaluru. Apply by 20 Dec 2026, 11:59 pm IST. Resume and transcript required.";

const USAGE = { promptTokens: 100, completionTokens: 50, totalTokens: 150 };

function response(content: string, model = "test-model"): ProviderResponse {
  return { content, model, usage: USAGE };
}

function silentLog(): ExtractionLogEvent[] {
  return [];
}

describe("extractOpportunity", () => {
  it("returns validated fields, evidence, and metadata on success", async () => {
    const complete = vi.fn(async () => response(JSON.stringify(validAnswer())));
    const logs = silentLog();
    const result = await extractOpportunity(PAGE_TEXT, {
      complete,
      log: (event) => logs.push(event),
    });

    expect(complete).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      ok: true,
      model: "test-model",
      usage: USAGE,
      fields: {
        title: "Frontend Engineering Intern",
        organization: "Acme Labs",
        category: "INTERNSHIP",
        deadline: "2026-12-20T23:59",
        deadlineTimezone: "Asia/Kolkata",
        eligibility: "Final-year students",
        requiredDocuments: ["Resume", "Transcript"],
        stipendOrPrize: "INR 30,000 per month",
        location: "Bengaluru, India",
        isRemote: false,
      },
    });
    if (!result.ok) return;
    expect(result.droppedFields).toEqual([]);
    expect(result.evidence.title).toEqual({ quote: "Frontend Engineering Intern", confidence: "high" });
    expect(result.evidence.deadline?.confidence).toBe("high");
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ outcome: "success", model: "test-model", attempt: 1, usage: USAGE });
  });

  it("asks the provider with temperature 0 and a system and user prompt", async () => {
    const complete = vi.fn(async (_request: ProviderRequest) => response(JSON.stringify(validAnswer())));
    await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    const request = complete.mock.calls[0][0];
    expect(request.temperature).toBe(0);
    expect(request.messages).toHaveLength(2);
    expect(request.messages[0].role).toBe("system");
    expect(request.messages[1].role).toBe("user");
    expect(request.messages[1].content).toContain(PAGE_TEXT);
  });

  it("caps the text sent to the model", async () => {
    const complete = vi.fn(async (request: ProviderRequest) => response(JSON.stringify(validAnswer())));
    const longText = "a".repeat(50_000);
    await extractOpportunity(longText, { complete, log: () => undefined, textLimit: 100 });
    const userPrompt = complete.mock.calls[0][0].messages[1].content;
    expect(userPrompt).not.toContain("a".repeat(101));
    expect(userPrompt.length).toBeLessThan(200);
  });

  it("accepts a JSON answer wrapped in a code fence", async () => {
    const complete = vi.fn(async () =>
      response("```json\n" + JSON.stringify(validAnswer()) + "\n```"),
    );
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    expect(result).toMatchObject({ ok: true, fields: { title: "Frontend Engineering Intern" } });
  });

  it("keeps empty fields empty and does not mark them as dropped", async () => {
    const answer = validAnswer();
    answer.eligibility = field(null, null, "low");
    answer.stipendOrPrize = field(null, null, "low");
    answer.requiredDocuments = field([], null, "low");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.fields.eligibility).toBeNull();
    expect(result.fields.stipendOrPrize).toBeNull();
    expect(result.fields.requiredDocuments).toEqual([]);
    expect(result.droppedFields).toEqual([]);
  });

  it("drops a field that has a value but no evidence", async () => {
    const answer = validAnswer();
    answer.title = field("Frontend Engineering Intern", "");
    answer.location = field("Bengaluru, India", null);
    answer.isRemote = field(true, "  ");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.fields.title).toBeNull();
    expect(result.fields.location).toBeNull();
    expect(result.fields.isRemote).toBeNull();
    expect(result.droppedFields).toEqual(expect.arrayContaining(["title", "location", "isRemote"]));
    expect(result.evidence.title).toBeUndefined();
  });

  it("drops a deadline that does not parse and never guesses", async () => {
    const answer = validAnswer();
    answer.deadline = field("next Friday", "Apply next Friday");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.fields.deadline).toBeNull();
    expect(result.droppedFields).toContain("deadline");
    expect(result.evidence.deadline).toBeUndefined();
  });

  it("rejects an impossible calendar date", async () => {
    const answer = validAnswer();
    answer.deadline = field("2026-02-30", "Apply by 30 Feb 2026");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.fields.deadline).toBeNull();
    expect(result.droppedFields).toContain("deadline");
  });

  it("normalizes a date-only deadline and a space separator", async () => {
    const answer = validAnswer();
    answer.deadline = field("2026-12-20 09:30", "20 Dec 2026, 9:30 am");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.fields.deadline).toBe("2026-12-20T09:30");
  });

  it("falls back to Asia/Kolkata when the timezone is invalid", async () => {
    const answer = validAnswer();
    answer.deadlineTimezone = field("Mars/Olympus", "somewhere");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.fields.deadlineTimezone).toBe("Asia/Kolkata");
    expect(result.droppedFields).toContain("deadlineTimezone");
  });

  it("uses Asia/Kolkata when the timezone is missing", async () => {
    const answer = validAnswer();
    answer.deadlineTimezone = field(null, null, "low");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.fields.deadlineTimezone).toBe("Asia/Kolkata");
    expect(result.droppedFields).not.toContain("deadlineTimezone");
  });

  it("returns empty-text without calling the provider for blank text", async () => {
    const complete = vi.fn();
    const result = await extractOpportunity("   \n  ", { complete, log: () => undefined });
    expect(result).toMatchObject({ ok: false, reason: "empty-text", retried: false });
    expect(complete).not.toHaveBeenCalled();
  });

  it("retries once on invalid JSON and then succeeds", async () => {
    const complete = vi
      .fn<(request: ProviderRequest) => Promise<ProviderResponse>>()
      .mockResolvedValueOnce(response("not json at all"))
      .mockResolvedValueOnce(response(JSON.stringify(validAnswer())));
    const logs: ExtractionLogEvent[] = [];
    const result = await extractOpportunity(PAGE_TEXT, {
      complete,
      log: (event) => logs.push(event),
    });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: true, fields: { title: "Frontend Engineering Intern" } });
    expect(logs.map((entry) => entry.outcome)).toEqual(["invalid-json", "success"]);
    const secondRequest = complete.mock.calls[1][0];
    expect(secondRequest.messages.length).toBeGreaterThan(2);
    expect(secondRequest.messages[secondRequest.messages.length - 1].role).toBe("user");
  });

  it("stops after two invalid JSON answers", async () => {
    const complete = vi.fn(async () => response("still not json"));
    const logs: ExtractionLogEvent[] = [];
    const result = await extractOpportunity(PAGE_TEXT, {
      complete,
      log: (event) => logs.push(event),
    });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: false, reason: "invalid-json", retried: true });
    expect(logs.map((entry) => entry.outcome)).toEqual(["invalid-json", "invalid-json"]);
  });

  it("retries once on a schema error and then succeeds", async () => {
    const bad = validAnswer();
    bad.category = field("SCHOLARSHIP", "Scholarship");
    const complete = vi
      .fn<() => Promise<ProviderResponse>>()
      .mockResolvedValueOnce(response(JSON.stringify(bad)))
      .mockResolvedValueOnce(response(JSON.stringify(validAnswer())));
    const logs: ExtractionLogEvent[] = [];
    const result = await extractOpportunity(PAGE_TEXT, {
      complete,
      log: (event) => logs.push(event),
    });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: true });
    expect(logs.map((entry) => entry.outcome)).toEqual(["schema-error", "success"]);
  });

  it("stops after two schema errors", async () => {
    const bad = validAnswer();
    delete (bad as Record<string, unknown>).title;
    const complete = vi.fn(async () => response(JSON.stringify(bad)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: false, reason: "schema-error", retried: true });
  });

  it("does not retry on a provider timeout", async () => {
    const complete = vi.fn(async () => {
      throw new ProviderError("timeout", "The model took too long to answer.");
    });
    const logs: ExtractionLogEvent[] = [];
    const result = await extractOpportunity(PAGE_TEXT, {
      complete,
      log: (event) => logs.push(event),
    });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: false, reason: "timeout", retried: false });
    expect(logs[0]).toMatchObject({ outcome: "provider-error", reason: "timeout" });
  });

  it("does not retry on a rate limit", async () => {
    const complete = vi.fn(async () => {
      throw new ProviderError("rate-limit", "Rate limit reached.", 429);
    });
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: false, reason: "rate-limit", retried: false });
  });

  it("does not retry on a config error and keeps the message", async () => {
    const complete = vi.fn(async () => {
      throw new ProviderError("config-error", "AI_PROVIDER_API_KEY is not set.");
    });
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      ok: false,
      reason: "config-error",
      message: "AI_PROVIDER_API_KEY is not set.",
      retried: false,
    });
  });

  it("returns a confidence level for every field", async () => {
    const answer = validAnswer();
    answer.title = field("Frontend Engineering Intern", "Frontend Engineering Intern", "high");
    answer.eligibility = field("Final-year students", "Final-year students", "low");
    answer.location = field("Bengaluru, India", "Bengaluru", "medium");
    const complete = vi.fn(async () => response(JSON.stringify(answer)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    if (!result.ok) return expect.fail("expected success");
    expect(result.confidence).toEqual({
      title: "high",
      organization: "high",
      category: "high",
      deadline: "high",
      deadlineTimezone: "high",
      eligibility: "low",
      requiredDocuments: "high",
      stipendOrPrize: "high",
      location: "medium",
      isRemote: "high",
    });
  });

  it("validates extracted fields with the shared opportunity schema", () => {
    const result = passesOpportunitySchema({
      title: "Frontend Intern",
      organization: "Acme",
      category: "INTERNSHIP",
      deadline: "2026-12-20",
      deadlineTimezone: "Asia/Kolkata",
      eligibility: null,
      requiredDocuments: ["Resume"],
      stipendOrPrize: null,
      location: "Bengaluru",
      isRemote: false,
    });
    expect(result).toBe(true);

    expect(
      passesOpportunitySchema({
        title: "Frontend Intern",
        organization: "Acme",
        category: "SCHOLARSHIP" as never,
        deadline: null,
        deadlineTimezone: "Asia/Kolkata",
        eligibility: null,
        requiredDocuments: [],
        stipendOrPrize: null,
        location: null,
        isRemote: null,
      }),
    ).toBe(false);

    expect(
      passesOpportunitySchema({
        title: "Frontend Intern",
        organization: "Acme",
        category: "INTERNSHIP",
        deadline: "next Friday",
        deadlineTimezone: "Asia/Kolkata",
        eligibility: null,
        requiredDocuments: [],
        stipendOrPrize: null,
        location: null,
        isRemote: null,
      }),
    ).toBe(false);

    expect(extractedOpportunitySchema.safeParse({ title: "Intern" }).success).toBe(true);
  });

  it("never crashes on a malformed answer with wrong field types", async () => {
    const bad = validAnswer();
    (bad.title as { value: unknown }).value = 123;
    (bad.requiredDocuments as { value: unknown }).value = "Resume";
    const complete = vi.fn(async () => response(JSON.stringify(bad)));
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    expect(result).toMatchObject({ ok: false, reason: "schema-error", retried: true });
  });

  it("treats a non-ProviderError throw as a network error", async () => {
    const complete = vi.fn(async () => {
      throw new Error("unexpected");
    });
    const result = await extractOpportunity(PAGE_TEXT, { complete, log: () => undefined });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: false, reason: "network-error", retried: false });
  });
});
