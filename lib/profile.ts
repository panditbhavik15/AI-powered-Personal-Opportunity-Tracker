// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Extended profile shape used by eligibility, skill-gap, and recommendation
// engines. The older fit-score helper keeps its original shape for backward
// compatibility.

import { parseStringList } from "@/lib/fit-score";
import {
  REMOTE_PREFERENCE_VALUES,
  type RemotePreferenceValue,
} from "@/lib/validators/profile";
import {
  CATEGORY_VALUES,
  type CategoryValue,
} from "@/lib/validators/opportunity";

export interface IntelligenceProfile {
  skills: string[];
  interests: string[];
  graduationYear: number | null;
  degree: string | null;
  college: string | null;
  cgpa: number | null;
  location: string | null;
  remotePreference: RemotePreferenceValue;
  careerGoals: string | null;
  preferredCategories: CategoryValue[];
  resumeUrl: string | null;
  portfolioUrl: string | null;
}

export interface ProfileRecordLike {
  skills?: unknown;
  interests?: unknown;
  graduationYear?: number | null;
  degree?: string | null;
  college?: string | null;
  cgpa?: number | null;
  location?: string | null;
  remotePreference?: string | null;
  careerGoals?: string | null;
  preferredCategories?: unknown;
  resumeUrl?: string | null;
  portfolioUrl?: string | null;
}

function nullableText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function parseCategories(value: unknown): CategoryValue[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<string>(CATEGORY_VALUES);
  const seen = new Set<string>();
  const result: CategoryValue[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const upper = item.trim().toUpperCase();
    if (!allowed.has(upper) || seen.has(upper)) continue;
    seen.add(upper);
    result.push(upper as CategoryValue);
  }
  return result;
}

export function profileIntelligenceFromRecord(
  record: ProfileRecordLike | null | undefined,
): IntelligenceProfile | null {
  if (!record) return null;
  const remote = record.remotePreference?.toUpperCase();
  const remotePreference: RemotePreferenceValue =
    remote && (REMOTE_PREFERENCE_VALUES as readonly string[]).includes(remote)
      ? (remote as RemotePreferenceValue)
      : "ANY";
  const cgpa =
    typeof record.cgpa === "number" && Number.isFinite(record.cgpa)
      ? record.cgpa
      : null;
  return {
    skills: parseStringList(record.skills),
    interests: parseStringList(record.interests),
    graduationYear:
      typeof record.graduationYear === "number" &&
      Number.isInteger(record.graduationYear)
        ? record.graduationYear
        : null,
    degree: nullableText(record.degree),
    college: nullableText(record.college),
    cgpa,
    location: nullableText(record.location),
    remotePreference,
    careerGoals: nullableText(record.careerGoals),
    preferredCategories: parseCategories(record.preferredCategories),
    resumeUrl: nullableText(record.resumeUrl),
    portfolioUrl: nullableText(record.portfolioUrl),
  };
}

/** True when at least one profile value can shape eligibility or scoring. */
export function hasIntelligenceProfileData(
  profile: IntelligenceProfile | null | undefined,
): boolean {
  if (!profile) return false;
  return (
    profile.skills.length > 0 ||
    profile.interests.length > 0 ||
    profile.graduationYear != null ||
    Boolean(profile.degree) ||
    Boolean(profile.college) ||
    profile.cgpa != null ||
    Boolean(profile.location) ||
    profile.remotePreference !== "ANY" ||
    Boolean(profile.careerGoals) ||
    profile.preferredCategories.length > 0
  );
}

/** Lists the profile fields that are still empty, for next-action hints. */
export function missingProfileFields(
  profile: IntelligenceProfile | null | undefined,
): string[] {
  if (!profile) {
    return ["skills", "degree", "graduation year", "career goals"];
  }
  const missing: string[] = [];
  if (profile.skills.length === 0) missing.push("skills");
  if (!profile.degree) missing.push("degree");
  if (profile.graduationYear == null) missing.push("graduation year");
  if (!profile.careerGoals) missing.push("career goals");
  if (profile.interests.length === 0) missing.push("interests");
  return missing;
}
