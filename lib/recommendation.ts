// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Explainable recommendation engine.
// Every point comes from a fixed, documented rule. Components with no data are
// excluded from the denominator so the score never invents a percentage.

import { getDaysRemaining } from "@/lib/deadline";
import {
  evaluateEligibility,
  type EligibilityResult,
} from "@/lib/eligibility";
import {
  hasIntelligenceProfileData,
  type IntelligenceProfile,
} from "@/lib/profile";
import { analyzeSkillGap, type SkillGapResult } from "@/lib/skill-gap";
import { findCatalogSkill, findSkillsInText } from "@/lib/skills";
import { parseStringList } from "@/lib/fit-score";
import {
  CATEGORY_LABELS,
  type CategoryValue,
} from "@/lib/validators/opportunity";

export interface RecommendationOpportunity {
  id: string;
  title: string;
  organization: string;
  category: CategoryValue;
  deadline?: Date | string | null;
  location?: string | null;
  isRemote?: boolean;
  eligibility?: string | null;
  notes?: string | null;
  sourceText?: string | null;
  sourceUrl?: string | null;
  requiredDocuments?: unknown;
  requiredSkills?: unknown;
  status?: string;
  applicationStage?: string;
}

export type ComponentKey =
  | "eligibility"
  | "skills"
  | "careerGoals"
  | "interests"
  | "deadline"
  | "sourceConfidence";

export type ComponentState = "strong" | "partial" | "weak" | "unknown";

export interface ScoreComponent {
  key: ComponentKey;
  label: string;
  maxPoints: number;
  earnedPoints: number;
  status: ComponentState;
  explanation: string;
}

export interface RecommendationResult {
  opportunityId: string;
  score: number;
  earnedPoints: number;
  availablePoints: number;
  dataCompleteness: number;
  components: ScoreComponent[];
  reasons: string[];
  missingQualifications: string[];
  eligibility: EligibilityResult;
  skillGap: SkillGapResult;
}

export interface RankedOpportunity {
  opportunity: RecommendationOpportunity;
  recommendation: RecommendationResult;
}

const WEIGHTS = {
  eligibility: 30,
  skills: 25,
  careerGoals: 10,
  interests: 10,
  deadline: 10,
  sourceConfidence: 15,
} as const;

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "become", "build", "by", "for",
  "from", "get", "i", "in", "into", "is", "it", "job", "my", "of", "on", "or",
  "role", "that", "the", "to", "want", "with", "work", "working", "career",
  "goal", "goals", "seeking", "looking", "become", "became", "as", "in",
]);

function goalTokens(value: string): string[] {
  const tokens = value
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
  return [...new Set(tokens)];
}

function opportunityText(opportunity: RecommendationOpportunity): string {
  return [
    opportunity.title,
    opportunity.organization,
    CATEGORY_LABELS[opportunity.category],
    opportunity.category,
    opportunity.eligibility ?? "",
    opportunity.notes ?? "",
    opportunity.sourceText ?? "",
    opportunity.location ?? "",
    parseStringList(opportunity.requiredDocuments).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function ratioComponent(
  key: ComponentKey,
  label: string,
  maxPoints: number,
  matched: number,
  total: number,
  matchedText: string,
  missingText: string,
): ScoreComponent {
  if (total === 0) {
    return {
      key,
      label,
      maxPoints,
      earnedPoints: 0,
      status: "unknown",
      explanation: "There is not enough information to score this factor.",
    };
  }
  const ratio = Math.max(0, Math.min(1, matched / total));
  const earnedPoints = Math.round(maxPoints * ratio);
  const status: ComponentState = ratio >= 0.75 ? "strong" : ratio > 0 ? "partial" : "weak";
  return {
    key,
    label,
    maxPoints,
    earnedPoints,
    status,
    explanation: matched > 0 ? matchedText : missingText,
  };
}

function careerGoalComponent(
  profile: IntelligenceProfile,
  opportunity: RecommendationOpportunity,
): ScoreComponent {
  const goals = profile.careerGoals?.trim() ?? "";
  if (!goals) {
    return {
      key: "careerGoals",
      label: "Career goal alignment",
      maxPoints: WEIGHTS.careerGoals,
      earnedPoints: 0,
      status: "unknown",
      explanation: "Add career goals to your profile to score alignment.",
    };
  }
  const tokens = goalTokens(goals);
  const text = opportunityText(opportunity);
  // Expand tokens through the skill catalogue so "ML engineer" matches
  // "machine learning" and "React developer" matches "React".
  const matched = tokens.filter((token) => {
    if (text.includes(token)) return true;
    const skill = findCatalogSkill(token);
    if (skill) {
      return findSkillsInText(text).some((item) => item.entry.id === skill.id);
    }
    return false;
  });
  const total = tokens.length || 1;
  if (matched.length === 0 && tokens.length > 0) {
    const skillMatches = findSkillsInText(goals).filter((item) =>
      findSkillsInText(text).some((other) => other.entry.id === item.entry.id),
    );
    if (skillMatches.length > 0) {
      return ratioComponent(
        "careerGoals",
        "Career goal alignment",
        WEIGHTS.careerGoals,
        skillMatches.length,
        tokens.length,
        `This listing matches your career goal terms: ${skillMatches.map((item) => item.name).join(", ")}.`,
        "No career goal terms were found in this listing.",
      );
    }
  }
  return ratioComponent(
    "careerGoals",
    "Career goal alignment",
    WEIGHTS.careerGoals,
    matched.length,
    total,
    `This listing aligns with your career goals: ${matched.slice(0, 4).join(", ")}.`,
    "None of your career goal terms appear in this listing.",
  );
}

function interestComponent(
  profile: IntelligenceProfile,
  opportunity: RecommendationOpportunity,
): ScoreComponent {
  const interests = profile.interests;
  const categories = profile.preferredCategories;
  if (interests.length === 0 && categories.length === 0) {
    return {
      key: "interests",
      label: "Interest alignment",
      maxPoints: WEIGHTS.interests,
      earnedPoints: 0,
      status: "unknown",
      explanation: "Add interests or preferred categories to score this factor.",
    };
  }
  const text = opportunityText(opportunity);
  const detectedIds = new Set(findSkillsInText(text).map((item) => item.entry.id));
  const matchedInterests = interests.filter((raw) => {
    const lower = raw.toLowerCase();
    if (text.includes(lower)) return true;
    const skill = findCatalogSkill(raw);
    return skill ? detectedIds.has(skill.id) : false;
  });
  const categorySelected = categories.includes(opportunity.category);
  const total = interests.length + (categories.length > 0 ? 1 : 0);
  const matched = matchedInterests.length + (categorySelected ? 1 : 0);
  const parts: string[] = [];
  if (matchedInterests.length > 0) parts.push(matchedInterests.join(", "));
  if (categorySelected) parts.push(`${CATEGORY_LABELS[opportunity.category]} category`);
  const explanation =
    parts.length > 0
      ? `Matches your interests: ${parts.join("; ")}.`
      : "None of your interests or selected categories match this listing.";
  return ratioComponent(
    "interests",
    "Interest alignment",
    WEIGHTS.interests,
    matched,
    total,
    explanation,
    explanation,
  );
}

function deadlineComponent(
  opportunity: RecommendationOpportunity,
  now: Date,
): ScoreComponent {
  if (!opportunity.deadline) {
    return {
      key: "deadline",
      label: "Deadline urgency",
      maxPoints: WEIGHTS.deadline,
      earnedPoints: 0,
      status: "unknown",
      explanation: "No deadline is saved. Confirm the closing date on the source page.",
    };
  }
  const days = getDaysRemaining(opportunity.deadline, now);
  if (Number.isNaN(days)) {
    return {
      key: "deadline",
      label: "Deadline urgency",
      maxPoints: WEIGHTS.deadline,
      earnedPoints: 0,
      status: "unknown",
      explanation: "The saved deadline is not a valid date.",
    };
  }
  if (days < 0) {
    return {
      key: "deadline",
      label: "Deadline urgency",
      maxPoints: WEIGHTS.deadline,
      earnedPoints: 0,
      status: "weak",
      explanation: `The deadline passed ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago.`,
    };
  }
  let earned = 3;
  let explanation = `The deadline is in ${days} day${days === 1 ? "" : "s"}.`;
  if (days <= 7) {
    earned = WEIGHTS.deadline;
    explanation = `The deadline is in ${days} day${days === 1 ? "" : "s"}, so it is urgent and still open.`;
  } else if (days <= 14) {
    earned = 8;
  } else if (days <= 30) {
    earned = 5;
  }
  return {
    key: "deadline",
    label: "Deadline urgency",
    maxPoints: WEIGHTS.deadline,
    earnedPoints: earned,
    status: earned >= 8 ? "strong" : earned >= 5 ? "partial" : "weak",
    explanation,
  };
}

function sourceConfidenceComponent(opportunity: RecommendationOpportunity): ScoreComponent {
  const parts: string[] = [];
  let earned = 0;
  if (opportunity.sourceUrl && /^https?:\/\//i.test(opportunity.sourceUrl)) {
    earned += 5;
    parts.push("source link saved");
  }
  if (opportunity.sourceText?.trim()) {
    earned += 4;
    parts.push("original posting text saved");
  }
  if (opportunity.eligibility?.trim()) {
    earned += 3;
    parts.push("eligibility text saved");
  }
  if (parseStringList(opportunity.requiredDocuments).length > 0) {
    earned += 2;
    parts.push("required documents listed");
  }
  if (parseStringList(opportunity.requiredSkills).length > 0) {
    earned += 1;
    parts.push("required skills listed");
  }
  earned = Math.min(earned, WEIGHTS.sourceConfidence);
  const status: ComponentState = earned >= 10 ? "strong" : earned > 0 ? "partial" : "weak";
  return {
    key: "sourceConfidence",
    label: "Source confidence",
    maxPoints: WEIGHTS.sourceConfidence,
    earnedPoints: earned,
    status,
    explanation:
      parts.length > 0
        ? `Source confidence comes from saved fields: ${parts.join(", ")}.`
        : "No source link, posting text, or requirements are saved. Verify this listing from its original source.",
  };
}

function buildReasons(components: ScoreComponent[]): string[] {
  const positive = components
    .filter((item) => item.earnedPoints > 0)
    .sort((a, b) => b.earnedPoints / b.maxPoints - a.earnedPoints / a.maxPoints);
  const reasons = positive.slice(0, 3).map((item) => item.explanation);
  if (reasons.length === 0) {
    reasons.push("No strong match yet. Review the missing qualifications and update your profile.");
  }
  return reasons;
}

function buildMissingQualifications(
  eligibility: EligibilityResult,
  skillGap: SkillGapResult,
): string[] {
  const missing: string[] = [];
  for (const condition of eligibility.conditions) {
    if (condition.status === "not_met") {
      missing.push(`Eligibility mismatch: ${condition.requirement}. ${condition.explanation}`);
    } else if (condition.status === "needs_verification") {
      missing.push(`Verify eligibility: ${condition.requirement}. ${condition.explanation}`);
    }
  }
  for (const skill of skillGap.missingSkills) {
    if (skill.importance === "low") continue;
    missing.push(`Missing ${skill.importance === "high" ? "required" : "useful"} skill: ${skill.skill}.`);
  }
  return [...new Set(missing)];
}

/**
 * Scores one opportunity against the profile. Returns null when the profile
 * has no usable data, so the UI never shows a made-up score.
 */
export function computeRecommendation(
  profile: IntelligenceProfile | null | undefined,
  opportunity: RecommendationOpportunity,
  now: Date = new Date(),
): RecommendationResult | null {
  if (!profile || !hasIntelligenceProfileData(profile)) {
    return null;
  }

  const eligibility = evaluateEligibility(profile, opportunity.eligibility, now);
  const skillGap = analyzeSkillGap(profile, opportunity, now);

  const eligibilityEarned =
    eligibility.status === "ELIGIBLE" ? WEIGHTS.eligibility : eligibility.status === "NEEDS_VERIFICATION" ? 10 : 0;
  const eligibilityComponent: ScoreComponent = {
    key: "eligibility",
    label: "Eligibility match",
    maxPoints: WEIGHTS.eligibility,
    earnedPoints: eligibilityEarned,
    status:
      eligibility.status === "ELIGIBLE"
        ? "strong"
        : eligibility.status === "NEEDS_VERIFICATION"
          ? "partial"
          : "weak",
    explanation: eligibility.summary,
  };

  const requiredCount = skillGap.requiredSkills.length;
  const matchedCount = skillGap.matchedSkills.length;
  const missingNames = skillGap.missingSkills.map((item) => item.skill);
  const skillsComponent: ScoreComponent = ratioComponent(
    "skills",
    "Skills match",
    WEIGHTS.skills,
    matchedCount,
    requiredCount,
    `Your profile matches ${matchedCount} of ${requiredCount} detected skills (${skillGap.matchedSkills.map((item) => item.skill).join(", ")}).`,
    requiredCount > 0
      ? `None of your profile skills match the detected requirements: ${missingNames.join(", ")}.`
      : "No required skills were detected in the listing text.",
  );
  if (requiredCount > 0 && matchedCount > 0 && missingNames.length > 0) {
    skillsComponent.explanation += ` Missing: ${missingNames.join(", ")}.`;
  }

  const components: ScoreComponent[] = [
    eligibilityComponent,
    skillsComponent,
    careerGoalComponent(profile, opportunity),
    interestComponent(profile, opportunity),
    deadlineComponent(opportunity, now),
    sourceConfidenceComponent(opportunity),
  ];

  const applicable = components.filter((item) => item.status !== "unknown");
  const earnedPoints = applicable.reduce((sum, item) => sum + item.earnedPoints, 0);
  const availablePoints = applicable.reduce((sum, item) => sum + item.maxPoints, 0);
  const score = availablePoints > 0 ? Math.round((earnedPoints / availablePoints) * 100) : 0;
  const dataCompleteness = Math.min(100, availablePoints);

  return {
    opportunityId: opportunity.id,
    score,
    earnedPoints,
    availablePoints,
    dataCompleteness,
    components,
    reasons: buildReasons(components),
    missingQualifications: buildMissingQualifications(eligibility, skillGap),
    eligibility,
    skillGap,
  };
}

function isClosedOpportunity(opportunity: RecommendationOpportunity): boolean {
  if (opportunity.applicationStage) {
    return opportunity.applicationStage === "SELECTED" || opportunity.applicationStage === "REJECTED";
  }
  return (
    opportunity.status === "OFFER" ||
    opportunity.status === "REJECTED" ||
    opportunity.status === "CLOSED"
  );
}

/** Ranks active opportunities by transparent score, then nearest deadline. */
export function rankOpportunities(
  profile: IntelligenceProfile | null | undefined,
  opportunities: RecommendationOpportunity[],
  now: Date = new Date(),
): RankedOpportunity[] {
  if (!profile || !hasIntelligenceProfileData(profile)) return [];
  return opportunities
    .filter((opportunity) => !isClosedOpportunity(opportunity))
    .map((opportunity) => ({
      opportunity,
      recommendation: computeRecommendation(profile, opportunity, now),
    }))
    .filter((item): item is RankedOpportunity => item.recommendation !== null)
    .sort((a, b) => {
      const scoreDiff = b.recommendation.score - a.recommendation.score;
      if (scoreDiff !== 0) return scoreDiff;
      const aDeadline = a.opportunity.deadline ? new Date(a.opportunity.deadline).getTime() : Infinity;
      const bDeadline = b.opportunity.deadline ? new Date(b.opportunity.deadline).getTime() : Infinity;
      if (aDeadline !== bDeadline) return aDeadline - bDeadline;
      return a.opportunity.title.localeCompare(b.opportunity.title);
    });
}
