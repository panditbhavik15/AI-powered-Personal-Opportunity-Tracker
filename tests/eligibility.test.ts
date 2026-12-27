// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { describe, expect, it } from "vitest";
import {
  evaluateEligibility,
  extractEligibilityRequirements,
  splitEligibilitySentences,
  type EligibilityProfile,
} from "@/lib/eligibility";

const NOW = new Date("2026-12-26T00:00:00.000Z");

function fullProfile(overrides: Partial<EligibilityProfile> = {}): EligibilityProfile {
  return {
    degree: "B.Tech Computer Science",
    college: "Example Institute",
    graduationYear: 2027,
    cgpa: 8.6,
    skills: ["React", "Python"],
    interests: ["AI"],
    careerGoals: "Machine learning engineer",
    location: "Bengaluru",
    ...overrides,
  };
}

describe("eligibility sentence extraction", () => {
  it("splits sentences and removes bullet markers and duplicates", () => {
    const sentences = splitEligibilitySentences(
      "- Final-year students are eligible. Minimum CGPA 7.0\nfinal-year students are eligible.",
    );
    expect(sentences).toHaveLength(2);
    expect(sentences[0]).toContain("Final-year");
  });

  it("extracts requirements with source evidence", () => {
    const requirements = extractEligibilityRequirements(
      "Students graduating in 2027 with a B.Tech degree and at least 7.5 CGPA. 2+ years of experience required.",
    );
    const types = requirements.map((item) => item.type);
    expect(types).toContain("graduation_year");
    expect(types).toContain("degree");
    expect(types).toContain("cgpa");
    expect(types).toContain("experience");
    for (const requirement of requirements) {
      expect(requirement.evidence.length).toBeGreaterThan(0);
    }
  });
});

describe("evaluateEligibility", () => {
  it("returns NEEDS_VERIFICATION when eligibility text is missing", () => {
    const result = evaluateEligibility(fullProfile(), null, NOW);
    expect(result.status).toBe("NEEDS_VERIFICATION");
    expect(result.conditions).toHaveLength(1);
    expect(result.conditions[0].status).toBe("needs_verification");
    expect(result.conditions[0].evidence).toContain("No eligibility");
    expect(result.summary).toMatch(/Needs verification/);
  });

  it("marks a matching profile ELIGIBLE with per-condition explanations and evidence", () => {
    const text =
      "Final-year students graduating in 2027 with a B.Tech degree are eligible. Minimum CGPA of 7.5 is required.";
    const result = evaluateEligibility(fullProfile(), text, NOW);
    expect(result.status).toBe("ELIGIBLE");
    expect(result.counts.notMet).toBe(0);
    expect(result.counts.needsVerification).toBe(0);
    expect(result.counts.met).toBeGreaterThanOrEqual(3);
    for (const condition of result.conditions) {
      expect(condition.status).toBe("met");
      expect(condition.explanation.length).toBeGreaterThan(0);
      expect(condition.evidence.length).toBeGreaterThan(0);
    }
    expect(result.summary).toMatch(/Eligible/);
    const cgpa = result.conditions.find((item) => item.type === "cgpa");
    expect(cgpa?.explanation).toContain("8.6");
  });

  it("marks graduation year, degree, and CGPA mismatches INELIGIBLE", () => {
    const text =
      "Students graduating in 2027 with a B.Tech degree and minimum CGPA 7.5. Open to 2027 batch only.";
    const result = evaluateEligibility(
      fullProfile({ graduationYear: 2024, degree: "B.A. History", cgpa: 6.1 }),
      text,
      NOW,
    );
    expect(result.status).toBe("INELIGIBLE");
    expect(result.counts.notMet).toBeGreaterThanOrEqual(3);
    const years = result.conditions.find((item) => item.type === "graduation_year");
    expect(years?.status).toBe("not_met");
    expect(years?.explanation).toContain("2024");
  });

  it("never assumes eligibility when profile fields are missing", () => {
    const text =
      "Students graduating in 2027 with a B.Tech degree and minimum CGPA 7.5 are eligible.";
    const result = evaluateEligibility(null, text);
    expect(result.status).toBe("NEEDS_VERIFICATION");
    expect(result.counts.notMet).toBe(0);
    expect(result.counts.needsVerification).toBeGreaterThan(0);
    const types = result.conditions.map((item) => item.type);
    expect(types).toContain("graduation_year");
    expect(types).toContain("cgpa");
    const yearCondition = result.conditions.find((item) => item.type === "graduation_year");
    expect(yearCondition?.missingProfileFields).toContain("graduationYear");
  });

  it("marks missing CGPA as needs verification, not ineligible", () => {
    const result = evaluateEligibility(
      fullProfile({ cgpa: null }),
      "Minimum CGPA 7.5 required.",
      NOW,
    );
    expect(result.status).toBe("NEEDS_VERIFICATION");
    const cgpa = result.conditions.find((item) => item.type === "cgpa");
    expect(cgpa?.status).toBe("needs_verification");
    expect(cgpa?.missingProfileFields).toContain("cgpa");
  });

  it("handles graduation year ranges such as 2026-2028", () => {
    const text = "Open to students graduating in 2026-2028.";
    const inside = evaluateEligibility(fullProfile({ graduationYear: 2027 }), text, NOW);
    expect(inside.status).toBe("ELIGIBLE");
    const outside = evaluateEligibility(fullProfile({ graduationYear: 2029 }), text, NOW);
    expect(outside.status).toBe("INELIGIBLE");
  });

  it("treats an ambiguous related field as needs verification", () => {
    const result = evaluateEligibility(
      fullProfile({ degree: "B.Tech Mechanical Engineering" }),
      "Final-year students in Computer Science or a related field.",
      NOW,
    );
    expect(result.status).toBe("NEEDS_VERIFICATION");
    const condition = result.conditions.find((item) => item.type === "field_of_study");
    expect(condition?.status).toBe("needs_verification");
    expect(condition?.explanation).toMatch(/related field/i);
  });

  it("does not convert percentage requirements using an assumed CGPA scale", () => {
    const result = evaluateEligibility(
      fullProfile({ cgpa: 9.1 }),
      "Minimum 60% aggregate marks required.",
      NOW,
    );
    expect(result.status).toBe("NEEDS_VERIFICATION");
    const condition = result.conditions.find((item) => item.type === "cgpa");
    expect(condition?.status).toBe("needs_verification");
    expect(condition?.explanation).toMatch(/percentage/i);
  });

  it("always needs verification for experience when the profile has no experience field", () => {
    const result = evaluateEligibility(
      fullProfile(),
      "2+ years of relevant experience required.",
      NOW,
    );
    expect(result.status).toBe("NEEDS_VERIFICATION");
    const condition = result.conditions.find((item) => item.type === "experience");
    expect(condition?.status).toBe("needs_verification");
    expect(condition?.missingProfileFields).toContain("years of experience");
  });

  it("accepts open-to-all listings only when the profile has at least one detail", () => {
    const withProfile = evaluateEligibility(fullProfile(), "Open to all students.", NOW);
    expect(withProfile.status).toBe("ELIGIBLE");
    const noProfile = evaluateEligibility(null, "Open to all students.", NOW);
    expect(noProfile.status).toBe("NEEDS_VERIFICATION");
  });

  it("marks unclassified constraints for manual verification with the quote", () => {
    const result = evaluateEligibility(
      fullProfile(),
      "Only Indian nationals are eligible. Candidates must have no active backlogs.",
      NOW,
    );
    expect(result.status).toBe("NEEDS_VERIFICATION");
    const other = result.conditions.filter((item) => item.type === "other");
    expect(other.length).toBeGreaterThanOrEqual(1);
    expect(other[0].evidence).toMatch(/Indian nationals|backlogs/);
    expect(other[0].explanation).toMatch(/manual/i);
  });

  it("uses final-year status as a match when graduation year is current or next year", () => {
    const result = evaluateEligibility(
      fullProfile({ graduationYear: 2027 }),
      "Final-year students are eligible.",
      NOW,
    );
    expect(result.status).toBe("ELIGIBLE");
    expect(result.conditions[0].explanation).toContain("2027");
  });
});
