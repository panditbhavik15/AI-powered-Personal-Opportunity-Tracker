import { describe, expect, it } from "vitest";

import { extractionAnswerSchema } from "@/lib/ai/extraction-schema";

function field(value: unknown, evidence: string | null = "quote", confidence = "high") {
  return { value, evidence, confidence };
}

export function validAnswer() {
  return {
    title: field("Frontend Engineering Intern"),
    organization: field("Acme Labs"),
    category: field("INTERNSHIP"),
    deadline: field("2026-12-20T23:59"),
    deadlineTimezone: field("Asia/Kolkata"),
    eligibility: field("Final-year students"),
    requiredDocuments: field(["Resume", "Transcript"]),
    stipendOrPrize: field("INR 30,000 per month"),
    location: field("Bengaluru, India"),
    isRemote: field(false),
  };
}

describe("extractionAnswerSchema", () => {
  it("accepts a complete answer", () => {
    const result = extractionAnswerSchema.safeParse(validAnswer());
    expect(result.success).toBe(true);
  });

  it("accepts null values with null evidence", () => {
    const answer = validAnswer();
    answer.eligibility = field(null, null, "low");
    const result = extractionAnswerSchema.safeParse(answer);
    expect(result.success).toBe(true);
  });

  it("rejects a missing field", () => {
    const answer = validAnswer() as Record<string, unknown>;
    delete answer.location;
    const result = extractionAnswerSchema.safeParse(answer);
    expect(result.success).toBe(false);
  });

  it("rejects an unknown category", () => {
    const answer = validAnswer();
    answer.category = field("BOOTCAMP");
    const result = extractionAnswerSchema.safeParse(answer);
    expect(result.success).toBe(false);
  });

  it("accepts scholarship, research, fellowship, and career program categories", () => {
    for (const category of [
      "SCHOLARSHIP",
      "RESEARCH",
      "FELLOWSHIP",
      "CAREER_PROGRAM",
    ]) {
      const answer = validAnswer();
      answer.category = field(category);
      const result = extractionAnswerSchema.safeParse(answer);
      expect(result.success).toBe(true);
    }
  });

  it("rejects an unknown confidence", () => {
    const answer = validAnswer();
    answer.title = field("Intern", "quote", "certain");
    const result = extractionAnswerSchema.safeParse(answer);
    expect(result.success).toBe(false);
  });

  it("rejects extra keys", () => {
    const answer = { ...validAnswer(), notes: field("extra") };
    const result = extractionAnswerSchema.safeParse(answer);
    expect(result.success).toBe(false);
  });

  it("rejects a non-array requiredDocuments value", () => {
    const answer = validAnswer();
    (answer.requiredDocuments as { value: unknown }).value = "Resume";
    const result = extractionAnswerSchema.safeParse(answer);
    expect(result.success).toBe(false);
  });
});
