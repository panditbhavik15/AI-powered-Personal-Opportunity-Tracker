// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { describe, expect, it } from "vitest";
import { analyzeSkillGap, inferRequiredSkills } from "@/lib/skill-gap";

const NOW = new Date("2026-12-26T00:00:00.000Z");

describe("skill gap analyzer", () => {
  it("detects required skills from listing text and classifies importance", () => {
    const required = inferRequiredSkills({
      title: "Backend Developer Intern",
      organization: "Acme",
      category: "INTERNSHIP",
      notes: "Python is required. Docker is a plus. SQL is preferred. Git and REST APIs are expected.",
    });
    const bySkill = new Map(required.map((item) => [item.skill, item]));
    expect(bySkill.get("Python")?.importance).toBe("high");
    expect(bySkill.get("Docker")?.importance).toBe("low");
    expect(bySkill.get("SQL")?.importance).toBe("low");
    expect(bySkill.get("Git")?.importance).toBe("medium");
    expect(bySkill.get("REST APIs")?.importance).toBe("medium");
    expect(required.every((item) => item.evidence.trim().length > 0)).toBe(true);
  });

  it("treats explicit required skills as high priority", () => {
    const required = inferRequiredSkills({
      title: "Data Intern",
      organization: "Acme",
      category: "INTERNSHIP",
      requiredSkills: ["Python", "SQL"],
    });
    expect(required.map((item) => item.skill)).toEqual(["Python", "SQL"]);
    expect(required.every((item) => item.importance === "high")).toBe(true);
    expect(required.every((item) => item.explicit)).toBe(true);
  });

  it("matches profile skills through aliases", () => {
    const gap = analyzeSkillGap(
      { skills: ["React.js", "ML", "node"] },
      {
        title: "AI Web Intern",
        organization: "Acme",
        category: "INTERNSHIP",
        notes: "React, Machine Learning, and Node.js are required.",
        deadline: new Date("2027-01-20T00:00:00.000Z"),
      },
      NOW,
    );
    expect(gap.missingSkills.some((item) => item.skill === "React")).toBe(false);
    expect(gap.missingSkills.some((item) => item.skill === "Machine Learning")).toBe(false);
    expect(gap.missingSkills.some((item) => item.skill === "Node.js")).toBe(false);
    expect(gap.matchedSkills.length).toBeGreaterThanOrEqual(3);
  });

  it("identifies missing skills and builds a learning roadmap", () => {
    const gap = analyzeSkillGap(
      { skills: ["React"] },
      {
        title: "Full Stack Intern",
        organization: "Acme",
        category: "INTERNSHIP",
        notes: "React and TypeScript are required. Python is required. Docker is preferred.",
        deadline: new Date("2027-02-28T00:00:00.000Z"),
      },
      NOW,
    );
    expect(gap.missingSkills.map((item) => item.skill)).toEqual(
      expect.arrayContaining(["TypeScript", "Python", "Docker"]),
    );
    expect(gap.summary).toMatch(/missing/);
    expect(gap.roadmap.length).toBe(gap.missingSkills.length);
    for (const step of gap.roadmap) {
      expect(step.steps.length).toBeGreaterThanOrEqual(2);
      expect(step.estimatedHours).toBeGreaterThan(0);
      expect(step.targetDate).not.toBeNull();
    }
    expect(gap.checklist.length).toBeGreaterThanOrEqual(4);
    expect(gap.checklist.some((item) => item.title.includes("Tailor your resume"))).toBe(true);
    expect(gap.checklist.some((item) => item.title.includes("Submit the application"))).toBe(true);
  });

  it("is deadline-aware for short deadlines and expired deadlines", () => {
    const opportunity = {
      title: "React Intern",
      organization: "Acme",
      category: "INTERNSHIP" as const,
      notes: "React and Python are required. Docker is preferred.",
      requiredDocuments: ["Resume"],
      deadline: new Date("2026-12-30T00:00:00.000Z"),
    };
    const critical = analyzeSkillGap({ skills: ["React"] }, opportunity, NOW);
    expect(critical.urgency).toBe("critical");
    expect(critical.daysRemaining).toBe(4);
    // Low-priority skill learning is deferred near a deadline.
    expect(critical.checklist.some((item) => item.relatedSkill === "Docker")).toBe(false);
    const pythonStep = critical.roadmap.find((item) => item.skill === "Python");
    expect(pythonStep?.targetDate).not.toBeNull();
    expect(new Date(pythonStep!.targetDate!).getTime()).toBeLessThanOrEqual(
      new Date("2026-12-30T00:00:00.000Z").getTime(),
    );

    const expired = analyzeSkillGap(
      { skills: ["React"] },
      { ...opportunity, deadline: new Date("2026-12-20T00:00:00.000Z") },
      NOW,
    );
    expect(expired.urgency).toBe("expired");
    expect(expired.roadmap.every((item) => item.targetDate === null)).toBe(true);
    expect(expired.roadmap[0].note).toMatch(/deadline has passed/i);
  });

  it("handles listings with no detectable skills", () => {
    const gap = analyzeSkillGap(
      { skills: ["React"] },
      {
        title: "Volunteer Coordinator",
        organization: "Community Group",
        category: "JOB",
        notes: "Help organize events and talk to participants.",
      },
      NOW,
    );
    expect(gap.requiredSkills).toEqual([]);
    expect(gap.missingSkills).toEqual([]);
    expect(gap.summary).toMatch(/No required skills/i);
    expect(gap.checklist.some((item) => item.id === "submit-application")).toBe(true);
  });
});
