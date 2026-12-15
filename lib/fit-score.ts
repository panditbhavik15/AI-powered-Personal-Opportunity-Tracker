// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { getDaysRemaining } from "@/lib/deadline";
import {
  CATEGORY_LABELS,
  type CategoryValue,
} from "@/lib/validators/opportunity";
import type { RemotePreferenceValue } from "@/lib/validators/profile";

export interface FitProfile {
  skills: string[];
  graduationYear?: number | null;
  location?: string | null;
  remotePreference: RemotePreferenceValue;
  interests: string[];
}

export interface FitOpportunity {
  title: string;
  organization: string;
  category: CategoryValue;
  deadline?: Date | string | null;
  location?: string | null;
  isRemote: boolean;
  eligibility?: string | null;
  notes?: string | null;
  requiredDocuments?: unknown;
}

export interface FitResult {
  score: number;
  reasons: string[];
}

const WEIGHTS = {
  skills: 30,
  graduation: 20,
  location: 20,
  interest: 20,
  deadline: 10,
} as const;

/** Reads a stored JSON field into a clean list of strings. */
export function parseStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      continue;
    }
    const trimmed = item.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/** Turns a stored profile record into the shape used by the fit score. */
export function profileFromRecord(record: {
  skills: unknown;
  graduationYear?: number | null;
  location?: string | null;
  remotePreference?: RemotePreferenceValue | null;
  interests: unknown;
}): FitProfile {
  return {
    skills: parseStringList(record.skills),
    graduationYear: record.graduationYear ?? null,
    location: record.location?.trim() || null,
    remotePreference: record.remotePreference ?? "ANY",
    interests: parseStringList(record.interests),
  };
}

/** True when the profile has at least one value that can shape a score. */
export function hasProfileData(profile: FitProfile | null | undefined): boolean {
  if (!profile) {
    return false;
  }
  return (
    profile.skills.length > 0 ||
    profile.interests.length > 0 ||
    profile.graduationYear != null ||
    Boolean(profile.location) ||
    profile.remotePreference !== "ANY"
  );
}

interface ReasonEntry {
  text: string;
  /** How far the component is from a neutral result. Higher sorts first. */
  impact: number;
}

function includesTerm(haystack: string, term: string): boolean {
  return haystack.toLowerCase().includes(term.toLowerCase());
}

function bulletList(items: string[], max = 3): string {
  const shown = items.slice(0, max).join(", ");
  return items.length > max ? `${shown}, and more` : shown;
}

function opportunityText(opportunity: FitOpportunity): string {
  return [
    opportunity.title,
    opportunity.organization,
    CATEGORY_LABELS[opportunity.category],
    opportunity.category,
    opportunity.eligibility ?? "",
    opportunity.notes ?? "",
    opportunity.location ?? "",
    parseStringList(opportunity.requiredDocuments).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function formatDays(days: number): string {
  return `${days} day${days === 1 ? "" : "s"}`;
}

/**
 * Computes a deterministic 0–100 fit score and 2–3 short reasons.
 * Returns null when the profile is empty, so the UI never shows a fake number.
 */
export function computeFitScore(
  profile: FitProfile | null | undefined,
  opportunity: FitOpportunity,
  now: Date = new Date(),
): FitResult | null {
  if (!profile || !hasProfileData(profile)) {
    return null;
  }

  const text = opportunityText(opportunity);
  const reasons: ReasonEntry[] = [];
  let earned = 0;
  let possible = 0;

  // 1. Skill match
  if (profile.skills.length > 0) {
    possible += WEIGHTS.skills;
    const matched = profile.skills.filter((skill) =>
      includesTerm(text, skill),
    );
    if (matched.length > 0) {
      earned += WEIGHTS.skills * (matched.length >= 2 ? 1 : 0.6);
      reasons.push({
        text: `Your skills match this opportunity: ${bulletList(matched)}.`,
        impact: 1,
      });
    } else {
      reasons.push({
        text: `None of your skills (${bulletList(profile.skills)}) appear in this listing.`,
        impact: 0.6,
      });
    }
  }

  // 2. Graduation year eligibility
  if (profile.graduationYear != null) {
    possible += WEIGHTS.graduation;
    const year = String(profile.graduationYear);
    const eligibility = (opportunity.eligibility ?? "").trim();
    const years: string[] = eligibility.match(/\b(19|20)\d{2}\b/g) ?? [];
    if (years.length > 0) {
      if (years.includes(year)) {
        earned += WEIGHTS.graduation;
        reasons.push({
          text: `The eligibility allows your graduation year (${year}).`,
          impact: 0.8,
        });
      } else {
        reasons.push({
          text: `The eligibility lists graduation year ${bulletList(years)}, not your year (${year}).`,
          impact: 0.9,
        });
      }
    } else if (/final[- ]year|graduat|student/i.test(eligibility)) {
      const currentYear = now.getFullYear();
      if (profile.graduationYear <= currentYear + 1) {
        earned += WEIGHTS.graduation;
        reasons.push({
          text: `You graduate in ${year}, which fits the student eligibility text.`,
          impact: 0.5,
        });
      } else {
        earned += WEIGHTS.graduation * 0.5;
        reasons.push({
          text: `The eligibility says student or final-year, but you graduate in ${year}. Check this rule.`,
          impact: 0.5,
        });
      }
    } else {
      earned += WEIGHTS.graduation * 0.5;
      reasons.push({
        text: `The listing does not state a graduation year. Check if ${year} is accepted.`,
        impact: 0.3,
      });
    }
  }

  // 3. Location and remote match
  const hasLocationRule =
    Boolean(profile.location) || profile.remotePreference !== "ANY";
  if (hasLocationRule) {
    possible += WEIGHTS.location;
    const prefLocation = profile.location?.trim() ?? "";
    const oppLocation = opportunity.location?.trim() ?? "";
    if (opportunity.isRemote) {
      if (profile.remotePreference === "ONSITE") {
        reasons.push({
          text: "This role is remote, but you prefer on-site work.",
          impact: 0.7,
        });
      } else {
        earned += WEIGHTS.location;
        reasons.push({
          text: "This role is remote, which matches your remote preference.",
          impact: 0.7,
        });
      }
    } else if (profile.remotePreference === "REMOTE") {
      reasons.push({
        text: "This role is not remote, but you prefer remote work.",
        impact: 0.7,
      });
    } else if (!prefLocation) {
      earned += WEIGHTS.location * 0.5;
      reasons.push({
        text: "You have no location preference, so the location does not reduce your score.",
        impact: 0.1,
      });
    } else if (!oppLocation) {
      earned += WEIGHTS.location * 0.5;
      reasons.push({
        text: "The listing does not state a location. Check it against your location.",
        impact: 0.3,
      });
    } else if (
      includesTerm(oppLocation, prefLocation) ||
      includesTerm(prefLocation, oppLocation)
    ) {
      earned += WEIGHTS.location;
      reasons.push({
        text: `This role is in ${oppLocation}, which matches your preferred location.`,
        impact: 0.8,
      });
    } else {
      reasons.push({
        text: `This role is in ${oppLocation}, not your preferred location (${prefLocation}).`,
        impact: 0.8,
      });
    }
  }

  // 4. Interest and category match
  if (profile.interests.length > 0) {
    possible += WEIGHTS.interest;
    const matched = profile.interests.filter((interest) =>
      includesTerm(text, interest),
    );
    if (matched.length > 0) {
      earned += WEIGHTS.interest;
      reasons.push({
        text: `This opportunity matches your interest in ${bulletList(matched)}.`,
        impact: 0.8,
      });
    } else {
      reasons.push({
        text: `None of your interests (${bulletList(profile.interests)}) match this listing.`,
        impact: 0.7,
      });
    }
  }

  // 5. Deadline urgency
  possible += WEIGHTS.deadline;
  if (opportunity.deadline) {
    const days = getDaysRemaining(opportunity.deadline, now);
    if (days < 0) {
      reasons.push({
        text: `The deadline passed ${formatDays(Math.abs(days))} ago.`,
        impact: 0.8,
      });
    } else if (days === 0) {
      earned += WEIGHTS.deadline;
      reasons.push({
        text: "The deadline is today, so apply now.",
        impact: 0.8,
      });
    } else if (days <= 14) {
      earned += WEIGHTS.deadline;
      reasons.push({
        text: `The deadline is in ${formatDays(days)}, so it is still open and urgent.`,
        impact: 0.7,
      });
    } else if (days <= 45) {
      earned += WEIGHTS.deadline * 0.7;
      reasons.push({
        text: `The deadline is in ${formatDays(days)}, so you have time to apply.`,
        impact: 0.4,
      });
    } else {
      earned += WEIGHTS.deadline * 0.4;
      reasons.push({
        text: `The deadline is in ${formatDays(days)}, so it is not urgent yet.`,
        impact: 0.3,
      });
    }
  } else {
    earned += WEIGHTS.deadline * 0.5;
    reasons.push({
      text: "The listing has no deadline. Confirm the closing date on the source page.",
      impact: 0.2,
    });
  }

  const normalized =
    possible > 0 ? Math.round((earned / possible) * 100) : 0;
  const score = Math.max(0, Math.min(100, normalized));

  const sorted = [...reasons].sort((a, b) => b.impact - a.impact);
  const picked: string[] = [];
  for (const entry of sorted) {
    if (picked.length >= 3) {
      break;
    }
    if (!picked.includes(entry.text)) {
      picked.push(entry.text);
    }
  }
  if (picked.length < 2) {
    const filler = `This is a ${CATEGORY_LABELS[opportunity.category].toLowerCase()} opportunity.`;
    if (!picked.includes(filler)) {
      picked.push(filler);
    }
  }
  if (picked.length < 2) {
    picked.push("Edit your profile to change this score.");
  }

  return { score, reasons: picked.slice(0, 3) };
}
