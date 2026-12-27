import { describe, expect, it } from "vitest";
import { opportunitySchema } from "@/lib/validators/opportunity";

const baseValidInput = {
  title: "Backend Engineering Intern",
  organization: "Acme Labs",
  category: "INTERNSHIP",
  sourceUrl: "https://example.com/jobs/backend-intern",
  sourceText: "6-month internship for final-year students",
  deadline: "2026-12-25T18:29:00.000Z",
  deadlineTimezone: "Asia/Kolkata",
  location: "Bengaluru",
  isRemote: true,
  stipendOrPrize: "₹45,000/month",
  eligibility: "Final-year B.Tech students",
  requiredDocuments: ["Resume", "Transcript"],
  status: "DISCOVERED",
  notes: "Ask alumni for referral",
};

describe("opportunitySchema", () => {
  it("accepts valid opportunity input", () => {
    const result = opportunitySchema.safeParse(baseValidInput);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Backend Engineering Intern");
      expect(result.data.deadline).toBeInstanceOf(Date);
      expect(result.data.requiredDocuments).toEqual(["Resume", "Transcript"]);
    }
  });

  it("rejects missing or blank title", () => {
    const missing = opportunitySchema.safeParse({
      ...baseValidInput,
      title: undefined,
    });
    expect(missing.success).toBe(false);

    const blank = opportunitySchema.safeParse({
      ...baseValidInput,
      title: "   ",
    });
    expect(blank.success).toBe(false);
  });

  it("rejects invalid category or status enum", () => {
    const badCategory = opportunitySchema.safeParse({
      ...baseValidInput,
      category: "BOOTCAMP",
    });
    expect(badCategory.success).toBe(false);

    const badStatus = opportunitySchema.safeParse({
      ...baseValidInput,
      status: "ARCHIVED",
    });
    expect(badStatus.success).toBe(false);
  });

  it("accepts scholarship, research, fellowship, and career program categories", () => {
    for (const category of [
      "SCHOLARSHIP",
      "RESEARCH",
      "FELLOWSHIP",
      "CAREER_PROGRAM",
    ]) {
      const result = opportunitySchema.safeParse({
        ...baseValidInput,
        category,
      });
      expect(result.success).toBe(true);
    }
  });

  it("accepts an empty requiredDocuments array", () => {
    const result = opportunitySchema.safeParse({
      title: "Winter Hackathon",
      organization: "DevGuild",
      category: "HACKATHON",
      requiredDocuments: [],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.requiredDocuments).toEqual([]);
      expect(result.data.deadlineTimezone).toBe("Asia/Kolkata");
      expect(result.data.status).toBe("DISCOVERED");
      expect(result.data.isRemote).toBe(false);
    }
  });
});
