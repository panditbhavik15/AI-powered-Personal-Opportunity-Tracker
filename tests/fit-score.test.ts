// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { describe, expect, it } from "vitest";
import {
  computeFitScore,
  hasProfileData,
  parseStringList,
  profileFromRecord,
  type FitOpportunity,
  type FitProfile,
} from "@/lib/fit-score";
import {
  extractProfileFormInput,
  profileSchema,
  splitTagList,
} from "@/lib/validators/profile";

const NOW = new Date("2026-12-15T00:00:00.000Z");

function baseOpportunity(overrides: Partial<FitOpportunity> = {}): FitOpportunity {
  return {
    title: "Frontend Engineering Intern",
    organization: "Acme Labs",
    category: "INTERNSHIP",
    deadline: "2026-12-25T00:00:00.000Z",
    location: "Bengaluru, India",
    isRemote: false,
    eligibility: "Final-year students graduating in 2027",
    notes: "React, TypeScript, and AI work on the web team.",
    requiredDocuments: ["Resume"],
    ...overrides,
  };
}

function fullProfile(overrides: Partial<FitProfile> = {}): FitProfile {
  return {
    skills: ["React", "TypeScript"],
    graduationYear: 2027,
    location: "Bengaluru",
    remotePreference: "ONSITE",
    interests: ["AI", "Web Development"],
    ...overrides,
  };
}

describe("fit-score", () => {
  it("returns null for an empty or missing profile", () => {
    expect(computeFitScore(null, baseOpportunity(), NOW)).toBeNull();
    expect(computeFitScore(undefined, baseOpportunity(), NOW)).toBeNull();
    expect(
      computeFitScore(
        {
          skills: [],
          interests: [],
          graduationYear: null,
          location: null,
          remotePreference: "ANY",
        },
        baseOpportunity(),
        NOW,
      ),
    ).toBeNull();
    expect(hasProfileData(null)).toBe(false);
  });

  it("returns 0–100 with 2–3 non-empty reasons for a full matching profile", () => {
    const result = computeFitScore(fullProfile(), baseOpportunity(), NOW);
    expect(result).not.toBeNull();
    expect(result!.score).toBe(100);
    expect(result!.reasons.length).toBeGreaterThanOrEqual(2);
    expect(result!.reasons.length).toBeLessThanOrEqual(3);
    for (const reason of result!.reasons) {
      expect(reason.trim().length).toBeGreaterThan(0);
    }
  });

  it("is deterministic for the same inputs", () => {
    const first = computeFitScore(fullProfile(), baseOpportunity(), NOW);
    const second = computeFitScore(fullProfile(), baseOpportunity(), NOW);
    expect(first).toEqual(second);
  });

  it("gives a lower score when skills, location, graduation year, and interests miss", () => {
    const result = computeFitScore(
      fullProfile({
        skills: ["Ruby on Rails", "Rust"],
        graduationYear: 2024,
        location: "Delhi",
        interests: ["Robotics", "Music"],
      }),
      baseOpportunity(),
      NOW,
    );
    expect(result).not.toBeNull();
    expect(result!.score).toBeLessThan(50);
    expect(result!.reasons.join(" ")).toMatch(/not your|None of your/);
  });

  it("scores skill matches by name and reports matched skills", () => {
    const result = computeFitScore(
      {
        skills: ["React", "Go"],
        interests: [],
        graduationYear: null,
        location: null,
        remotePreference: "ANY",
      },
      baseOpportunity(),
      NOW,
    );
    expect(result!.reasons.some((r) => r.includes("React"))).toBe(true);

    const miss = computeFitScore(
      {
        skills: ["Go"],
        interests: [],
        graduationYear: null,
        location: null,
        remotePreference: "ANY",
      },
      baseOpportunity(),
      NOW,
    );
    expect(miss!.reasons.some((r) => /None of your skills/i.test(r))).toBe(true);
  });

  it("detects a graduation year mismatch", () => {
    const result = computeFitScore(
      fullProfile({ graduationYear: 2025, skills: [], interests: [], location: null }),
      baseOpportunity(),
      NOW,
    );
    expect(result!.reasons.some((r) => r.includes("2025"))).toBe(true);
  });

  it("handles remote preference and remote roles", () => {
    const remoteRole = baseOpportunity({ isRemote: true, location: null });
    const remoteOnly = {
      skills: [],
      interests: [],
      graduationYear: null,
      location: null,
      remotePreference: "REMOTE" as const,
    };
    const prefersRemote = computeFitScore(remoteOnly, remoteRole, NOW);
    expect(prefersRemote!.score).toBe(100);
    expect(prefersRemote!.reasons.some((r) => /remote/i.test(r))).toBe(true);

    const prefersOnsite = computeFitScore(
      { ...remoteOnly, remotePreference: "ONSITE" as const },
      remoteRole,
      NOW,
    );
    expect(prefersOnsite!.score).toBeLessThan(100);
    expect(prefersOnsite!.reasons.some((r) => /prefer on-site/i.test(r))).toBe(
      true,
    );

    const remoteMiss = computeFitScore(
      remoteOnly,
      baseOpportunity({ isRemote: false }),
      NOW,
    );
    expect(remoteMiss!.reasons.some((r) => /not remote/i.test(r))).toBe(true);
  });

  it("reports deadline urgency and expired deadlines", () => {
    const skillsOnly = {
      skills: ["React"],
      interests: [],
      graduationYear: null,
      location: null,
      remotePreference: "ANY" as const,
    };
    const noDeadline = baseOpportunity({ deadline: null });
    const result = computeFitScore(skillsOnly, noDeadline, NOW);
    expect(result!.reasons.some((r) => /no deadline/i.test(r))).toBe(true);

    const expired = baseOpportunity({ deadline: "2026-12-01T00:00:00.000Z" });
    const expiredResult = computeFitScore(skillsOnly, expired, NOW);
    expect(expiredResult!.score).toBeLessThan(100);
    expect(expiredResult!.reasons.some((r) => /passed/i.test(r))).toBe(true);
  });

  it("always returns at least 2 reasons for partial profiles", () => {
    const result = computeFitScore(
      {
        skills: [],
        interests: ["AI"],
        graduationYear: null,
        location: null,
        remotePreference: "ANY",
      },
      baseOpportunity(),
      NOW,
    );
    expect(result).not.toBeNull();
    expect(result!.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it("parses JSON list fields and ignores invalid values", () => {
    expect(parseStringList(["React", " react ", "", 5, "Node"])).toEqual([
      "React",
      "Node",
    ]);
    expect(parseStringList("not-an-array")).toEqual([]);
    const profile = profileFromRecord({
      skills: ["React"],
      graduationYear: 2027,
      location: "  Pune  ",
      remotePreference: "REMOTE",
      interests: ["AI"],
    });
    expect(profile).toEqual({
      skills: ["React"],
      graduationYear: 2027,
      location: "Pune",
      remotePreference: "REMOTE",
      interests: ["AI"],
    });
  });
});

describe("profile validators", () => {
  it("splits comma and newline lists and removes duplicates", () => {
    expect(splitTagList("React, Node.js\nreact,  , Python")).toEqual([
      "React",
      "Node.js",
      "Python",
    ]);
  });

  it("accepts a valid profile form", () => {
    const fd = new FormData();
    fd.set("skills", "React, TypeScript");
    fd.set("graduationYear", "2027");
    fd.set("location", "Bengaluru");
    fd.set("remotePreference", "REMOTE");
    fd.set("interests", "AI, Hackathons");
    const parsed = profileSchema.safeParse(extractProfileFormInput(fd));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        skills: ["React", "TypeScript"],
        graduationYear: 2027,
        location: "Bengaluru",
        remotePreference: "REMOTE",
        interests: ["AI", "Hackathons"],
      });
    }
  });

  it("accepts an empty profile and defaults to ANY remote preference", () => {
    const parsed = profileSchema.safeParse(extractProfileFormInput(new FormData()));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.graduationYear).toBeNull();
      expect(parsed.data.location).toBeNull();
      expect(parsed.data.remotePreference).toBe("ANY");
      expect(parsed.data.skills).toEqual([]);
    }
  });

  it("rejects bad graduation year and remote preference", () => {
    const fd = new FormData();
    fd.set("graduationYear", "abcd");
    fd.set("remotePreference", "MOON");
    const parsed = profileSchema.safeParse(extractProfileFormInput(fd));
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path[0]);
      expect(fields).toContain("graduationYear");
      expect(fields).toContain("remotePreference");
    }
  });
});
