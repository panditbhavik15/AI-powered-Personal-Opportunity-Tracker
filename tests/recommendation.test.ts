// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { describe, expect, it } from "vitest";
import { profileIntelligenceFromRecord } from "@/lib/profile";
import {
  computeRecommendation,
  rankOpportunities,
  type RecommendationOpportunity,
} from "@/lib/recommendation";

const NOW = new Date("2026-12-26T00:00:00.000Z");

function profile(overrides: Record<string, unknown> = {}) {
  return profileIntelligenceFromRecord({
    skills: ["React", "TypeScript", "Node.js"],
    degree: "B.Tech Computer Science",
    college: "Example Institute",
    graduationYear: 2027,
    cgpa: 8.6,
    interests: ["AI", "Web Development"],
    careerGoals: "Frontend engineer building AI products",
    location: "Bengaluru",
    remotePreference: "ANY",
    preferredCategories: ["INTERNSHIP"],
    ...overrides,
  })!;
}

function opportunity(overrides: Partial<RecommendationOpportunity> = {}): RecommendationOpportunity {
  return {
    id: "opp-1",
    title: "Frontend Engineering Intern",
    organization: "Acme Labs",
    category: "INTERNSHIP",
    deadline: new Date("2026-12-31T00:00:00.000Z"),
    location: "Bengaluru",
    isRemote: false,
    eligibility:
      "Final-year students graduating in 2027 with a B.Tech degree and minimum CGPA 7.5. Computer Science or a related field preferred.",
    notes: "React, TypeScript, Node.js, and AI. Python is required for data tasks. Docker is a plus.",
    sourceText: "Frontend Engineering Intern at Acme Labs. Apply by 31 Dec 2026.",
    sourceUrl: "https://example.com/internships/frontend",
    requiredDocuments: ["Resume"],
    requiredSkills: ["React", "TypeScript", "Node.js"],
    ...overrides,
  };
}

describe("recommendation engine", () => {
  it("returns null when the profile has no usable data", () => {
    expect(computeRecommendation(null, opportunity(), NOW)).toBeNull();
    const empty = profileIntelligenceFromRecord({
      skills: [],
      interests: [],
      preferredCategories: [],
      graduationYear: null,
      degree: null,
      careerGoals: null,
    });
    expect(computeRecommendation(empty, opportunity(), NOW)).toBeNull();
    expect(rankOpportunities(null, [opportunity()], NOW)).toEqual([]);
  });

  it("returns a transparent score breakdown that adds up correctly", () => {
    const result = computeRecommendation(profile(), opportunity(), NOW)!;
    expect(result.components.map((item) => item.key)).toEqual([
      "eligibility",
      "skills",
      "careerGoals",
      "interests",
      "deadline",
      "sourceConfidence",
    ]);
    const applicable = result.components.filter((item) => item.status !== "unknown");
    const earned = applicable.reduce((sum, item) => sum + item.earnedPoints, 0);
    const available = applicable.reduce((sum, item) => sum + item.maxPoints, 0);
    expect(result.earnedPoints).toBe(earned);
    expect(result.availablePoints).toBe(available);
    expect(result.score).toBe(Math.round((earned / available) * 100));
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.dataCompleteness).toBe(available);
    expect(result.reasons.length).toBeGreaterThanOrEqual(1);
    for (const component of result.components) {
      expect(component.explanation.length).toBeGreaterThan(0);
      expect(component.earnedPoints).toBeGreaterThanOrEqual(0);
      expect(component.earnedPoints).toBeLessThanOrEqual(component.maxPoints);
    }
  });

  it("is deterministic for the same inputs", () => {
    const first = computeRecommendation(profile(), opportunity(), NOW);
    const second = computeRecommendation(profile(), opportunity(), NOW);
    expect(first).toEqual(second);
  });

  it("rewards eligibility and lists unmet eligibility in missing qualifications", () => {
    const eligible = computeRecommendation(profile(), opportunity(), NOW)!;
    const ineligible = computeRecommendation(
      profile({ graduationYear: 2024 }),
      opportunity(),
      NOW,
    )!;
    expect(eligible.eligibility.status).toBe("ELIGIBLE");
    expect(ineligible.eligibility.status).toBe("INELIGIBLE");
    expect(ineligible.components[0].earnedPoints).toBeLessThan(
      eligible.components[0].earnedPoints,
    );
    expect(ineligible.score).toBeLessThan(eligible.score);
    expect(
      ineligible.missingQualifications.some((item) => /Eligibility mismatch/i.test(item)),
    ).toBe(true);
  });

  it("shows missing skills and does not score skills when none are detected", () => {
    const withMissing = computeRecommendation(
      profile({ skills: ["React"] }),
      opportunity({ requiredSkills: ["React", "Docker"], notes: "React and Docker required." }),
      NOW,
    )!;
    const skills = withMissing.components.find((item) => item.key === "skills")!;
    expect(skills.earnedPoints).toBeGreaterThan(0);
    expect(skills.earnedPoints).toBeLessThan(skills.maxPoints);
    expect(
      withMissing.missingQualifications.some((item) => item.includes("Docker")),
    ).toBe(true);

    const none = computeRecommendation(
      profile(),
      opportunity({
        title: "General Management Trainee",
        organization: "Northwind",
        category: "JOB",
        notes: "General role with no technical skills listed.",
        sourceText: "General role.",
        eligibility: "Open to all students.",
        requiredSkills: [],
      }),
      NOW,
    )!;
    const unknownSkills = none.components.find((item) => item.key === "skills")!;
    expect(unknownSkills.status).toBe("unknown");
    expect(none.availablePoints).toBeLessThan(100);
  });

  it("excludes missing deadline and profile gaps from the score denominator", () => {
    const withoutDeadline = computeRecommendation(
      profile({ interests: [], careerGoals: null, preferredCategories: [] }),
      opportunity({ deadline: null }),
      NOW,
    )!;
    const deadline = withoutDeadline.components.find((item) => item.key === "deadline")!;
    expect(deadline.status).toBe("unknown");
    expect(deadline.earnedPoints).toBe(0);
    expect(withoutDeadline.components.find((item) => item.key === "interests")!.status).toBe("unknown");
    expect(withoutDeadline.components.find((item) => item.key === "careerGoals")!.status).toBe("unknown");
    expect(withoutDeadline.availablePoints).toBe(30 + 25 + 15);
  });

  it("reduces deadline points after the deadline passes", () => {
    const urgent = computeRecommendation(profile(), opportunity(), NOW)!;
    const expired = computeRecommendation(
      profile(),
      opportunity({ deadline: new Date("2026-12-20T00:00:00.000Z") }),
      NOW,
    )!;
    const urgentDeadline = urgent.components.find((item) => item.key === "deadline")!;
    const expiredDeadline = expired.components.find((item) => item.key === "deadline")!;
    expect(urgentDeadline.earnedPoints).toBe(10);
    expect(expiredDeadline.earnedPoints).toBe(0);
    expect(expiredDeadline.explanation).toMatch(/passed/);
  });

  it("reports source confidence from the saved source fields", () => {
    const complete = computeRecommendation(profile(), opportunity(), NOW)!;
    const empty = computeRecommendation(
      profile(),
      opportunity({
        sourceUrl: null,
        sourceText: null,
        eligibility: null,
        requiredDocuments: [],
        requiredSkills: [],
      }),
      NOW,
    )!;
    const completeSource = complete.components.find((item) => item.key === "sourceConfidence")!;
    const emptySource = empty.components.find((item) => item.key === "sourceConfidence")!;
    expect(completeSource.earnedPoints).toBe(15);
    expect(emptySource.earnedPoints).toBe(0);
    expect(emptySource.status).toBe("weak");
  });

  it("ranks better matches first and uses the nearest deadline as tie-breaker", () => {
    const strong = opportunity({
      id: "strong",
      deadline: new Date("2026-12-27T00:00:00.000Z"),
    });
    const weak = opportunity({
      id: "weak",
      title: "Sales Associate",
      organization: "Unknown Co",
      category: "JOB",
      eligibility: "MBA graduates only with 5 years of experience.",
      notes: "Sales and CRM work. No technical skills.",
      requiredSkills: [],
      sourceUrl: null,
      sourceText: null,
    });
    // Same score as each other; both are inside the 7-day urgency band.
    const earlier = opportunity({
      id: "earlier",
      deadline: new Date("2026-12-29T00:00:00.000Z"),
    });
    const later = opportunity({
      id: "later",
      deadline: new Date("2026-12-30T00:00:00.000Z"),
    });
    const ranked = rankOpportunities(
      profile(),
      [weak, later, strong, earlier],
      NOW,
    );
    expect(ranked[0].opportunity.id).toBe("strong");
    expect(ranked[ranked.length - 1].opportunity.id).toBe("weak");
    const earlierIndex = ranked.findIndex((item) => item.opportunity.id === "earlier");
    const laterIndex = ranked.findIndex((item) => item.opportunity.id === "later");
    expect(earlierIndex).toBeLessThan(laterIndex);
  });

  it("excludes selected, rejected, and closed opportunities from rankings", () => {
    const ranked = rankOpportunities(
      profile(),
      [
        opportunity({ id: "active", applicationStage: "SAVED" }),
        opportunity({ id: "selected", applicationStage: "SELECTED" }),
        opportunity({ id: "rejected", applicationStage: "REJECTED" }),
        opportunity({ id: "closed", status: "CLOSED" }),
      ],
      NOW,
    );
    expect(ranked.map((item) => item.opportunity.id)).toEqual(["active"]);
  });

  it("gives credit for selected preferred categories and interest matches", () => {
    const result = computeRecommendation(profile(), opportunity(), NOW)!;
    const interest = result.components.find((item) => item.key === "interests")!;
    expect(interest.earnedPoints).toBeGreaterThan(0);
    expect(interest.explanation).toMatch(/Internship category/);
  });
});
