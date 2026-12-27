// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// AI Skill Gap Analyzer: compares required skills from a listing with the
// user's profile, classifies importance, and builds a deadline-aware roadmap
// and preparation checklist.

import { getDaysRemaining } from "@/lib/deadline";
import {
  canonicalSkillKey,
  canonicalSkillName,
  findCatalogSkill,
  findSkillsInText,
  learningStepsFor,
  normalizeSkillList,
  type SkillCatalogEntry,
  type SkillImportance,
} from "@/lib/skills";
import { parseStringList } from "@/lib/fit-score";

export interface SkillGapProfile {
  skills: string[];
  interests?: string[];
  careerGoals?: string | null;
}

export interface SkillGapOpportunity {
  title: string;
  organization: string;
  category: string;
  eligibility?: string | null;
  notes?: string | null;
  sourceText?: string | null;
  requiredDocuments?: unknown;
  requiredSkills?: unknown;
  deadline?: Date | string | null;
}

export interface RequiredSkill {
  skill: string;
  key: string;
  importance: SkillImportance;
  evidence: string;
  explicit: boolean;
}

export interface MissingSkill extends RequiredSkill {
  learningSteps: string[];
  estimatedHours: number;
  priority: number;
}

export interface RoadmapStep {
  skill: string;
  importance: SkillImportance;
  estimatedHours: number;
  steps: string[];
  targetDate: string | null;
  note: string;
}

export interface PrepChecklistItem {
  id: string;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  relatedSkill?: string;
  dueDate: string | null;
}

export type PreparationUrgency = "expired" | "critical" | "soon" | "normal" | "unknown";

export interface SkillGapResult {
  requiredSkills: RequiredSkill[];
  matchedSkills: RequiredSkill[];
  missingSkills: MissingSkill[];
  existingSkills: string[];
  roadmap: RoadmapStep[];
  checklist: PrepChecklistItem[];
  urgency: PreparationUrgency;
  daysRemaining: number | null;
  summary: string;
}

const IMPORTANCE_RANK: Record<SkillImportance, number> = { high: 0, medium: 1, low: 2 };

function sentencesOf(text: string): string[] {
  return text
    .replace(/\r/g, "\n")
    .split(/\n+|(?<=[.!?;])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function importanceForContext(text: string): SkillImportance {
  if (/\b(?:required|must[- ]have|must know|essential|mandatory|strong|proficien\w*|expert|solid|hands[- ]on|extensive)\b/i.test(text)) {
    return "high";
  }
  if (/\b(?:preferred|nice[- ]to[- ]have|bonus|plus|familiar\w*|optional|good to have|advantage)\b/i.test(text)) {
    return "low";
  }
  return "medium";
}

function opportunityText(opportunity: SkillGapOpportunity): string {
  return [
    opportunity.title,
    opportunity.organization,
    opportunity.category,
    opportunity.eligibility ?? "",
    opportunity.notes ?? "",
    opportunity.sourceText ?? "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Gets required skills from the explicit field (if set) and from the listing
 * text. Importance comes from the sentence around each mention.
 */
export function inferRequiredSkills(opportunity: SkillGapOpportunity): RequiredSkill[] {
  const explicitValues = parseStringList(opportunity.requiredSkills);
  const text = opportunityText(opportunity);
  const sentences = sentencesOf(text);
  const result = new Map<string, RequiredSkill>();

  for (const raw of explicitValues) {
    const key = canonicalSkillKey(raw);
    const skill = canonicalSkillName(raw);
    const mention = sentences.find((sentence) => sentence.toLowerCase().includes(raw.toLowerCase()));
    result.set(key, {
      skill,
      key,
      importance: "high",
      evidence: mention ?? "Listed in the opportunity's required skills.",
      explicit: true,
    });
  }

  for (const detected of findSkillsInText(text)) {
    const key = detected.entry.id;
    const mention = sentences.find((sentence) =>
      findSkillsInText(sentence).some((item) => item.entry.id === key),
    );
    const fromText = importanceForContext(mention ?? detected.name);
    const existing = result.get(key);
    if (!existing) {
      result.set(key, {
        skill: detected.name,
        key,
        importance: fromText,
        evidence: mention ?? detected.name,
        explicit: false,
      });
    } else if (!existing.explicit) {
      existing.importance = fromText;
      existing.evidence = mention ?? existing.evidence;
    } else if (existing.explicit && mention) {
      // Keep explicit = high, but improve evidence when the text has context.
      existing.evidence = mention;
    }
  }

  return [...result.values()].sort((a, b) => {
    const rank = IMPORTANCE_RANK[a.importance] - IMPORTANCE_RANK[b.importance];
    return rank !== 0 ? rank : a.skill.localeCompare(b.skill);
  });
}

function existingSkillMap(profile: SkillGapProfile | null | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const raw of normalizeSkillList(parseStringList(profile?.skills))) {
    map.set(canonicalSkillKey(raw), canonicalSkillName(raw));
  }
  return map;
}

function urgencyFor(days: number | null): PreparationUrgency {
  if (days === null) return "unknown";
  if (days < 0) return "expired";
  if (days <= 7) return "critical";
  if (days <= 30) return "soon";
  return "normal";
}

function isoDate(date: Date): string {
  return date.toISOString();
}

function formatDays(days: number): string {
  return `${days} day${days === 1 ? "" : "s"}`;
}

interface LearningMeta {
  steps: string[];
  hours: number;
}

function learningMeta(skill: string, importance: SkillImportance): LearningMeta {
  const entry: SkillCatalogEntry | null = findCatalogSkill(skill);
  const baseSteps = entry
    ? learningStepsFor(entry)
    : [
        `Learn the fundamentals of ${skill} from one structured course or official guide.`,
        `Build one small project that uses ${skill} and add it to your resume projects.`,
        `Practice 5 interview-style questions on ${skill} and note your answers.`,
      ];
  const baseHours = entry?.estimatedHours ?? (importance === "high" ? 20 : importance === "medium" ? 12 : 6);
  const factor = importance === "high" ? 1 : importance === "medium" ? 0.75 : 0.5;
  return { steps: baseSteps, hours: Math.max(2, Math.round(baseHours * factor)) };
}

/**
 * Builds the gap analysis, learning roadmap, and preparation checklist.
 * Deadline-aware: when little time is left, only high-value items are
 * scheduled first and the checklist explains the trade-off.
 */
export function analyzeSkillGap(
  profile: SkillGapProfile | null | undefined,
  opportunity: SkillGapOpportunity,
  now: Date = new Date(),
): SkillGapResult {
  const existingMap = existingSkillMap(profile);
  const existingSkills = normalizeSkillList(parseStringList(profile?.skills));
  const requiredSkills = inferRequiredSkills(opportunity);

  const matchedSkills: RequiredSkill[] = [];
  const missingSkills: MissingSkill[] = [];

  for (const required of requiredSkills) {
    if (existingMap.has(required.key)) {
      matchedSkills.push(required);
      continue;
    }
    const meta = learningMeta(required.skill, required.importance);
    missingSkills.push({
      ...required,
      learningSteps: meta.steps,
      estimatedHours: meta.hours,
      priority: (3 - IMPORTANCE_RANK[required.importance]) * 100 + meta.hours,
    });
  }

  missingSkills.sort((a, b) => {
    const rank = IMPORTANCE_RANK[a.importance] - IMPORTANCE_RANK[b.importance];
    return rank !== 0 ? rank : a.skill.localeCompare(b.skill);
  });

  const daysRemaining = opportunity.deadline
    ? getDaysRemaining(opportunity.deadline, now)
    : null;
  const urgency = urgencyFor(daysRemaining);
  const deadlineDate = opportunity.deadline ? new Date(opportunity.deadline) : null;
  const validDeadline =
    deadlineDate && !Number.isNaN(deadlineDate.getTime()) ? deadlineDate : null;

  // Schedule learning items from highest importance downward. Study time is
  // budgeted at 2 focused hours per day.
  const roadmap: RoadmapStep[] = [];
  let studyDaysUsed = 0;
  for (const missing of missingSkills) {
    const studyDays = Math.max(1, Math.ceil(missing.estimatedHours / 2));
    let targetDate: string | null = null;
    let note = "";
    if (urgency === "expired") {
      note = "The deadline has passed. Use this roadmap for a future application.";
    } else if (!validDeadline || daysRemaining === null) {
      targetDate = isoDate(new Date(now.getTime() + studyDays * 86_400_000));
      note = "No deadline saved; this is a suggested study pace of 2 hours per day.";
    } else if (urgency === "critical") {
      if (missing.importance === "high") {
        const target = new Date(now.getTime() + Math.min(studyDays, Math.max(1, daysRemaining)) * 86_400_000);
        targetDate = isoDate(target.getTime() > validDeadline.getTime() ? validDeadline : target);
        note = "Short deadline: focus on the first step of this high-priority skill first.";
      } else {
        note = "Short deadline: defer this skill until after you submit the application.";
      }
    } else {
      studyDaysUsed += studyDays;
      const maxDaysBeforeDeadline = Math.max(0, daysRemaining - 1);
      const daysToUse = Math.min(studyDaysUsed, maxDaysBeforeDeadline);
      const target = new Date(now.getTime() + Math.max(1, daysToUse) * 86_400_000);
      targetDate = isoDate(target.getTime() > validDeadline.getTime() ? validDeadline : target);
      note =
        studyDaysUsed > maxDaysBeforeDeadline
          ? "More study time than days remain: keep the scope small and prioritize the fundamentals."
          : "Fits before the deadline at a pace of about 2 focused hours per day.";
    }
    roadmap.push({
      skill: missing.skill,
      importance: missing.importance,
      estimatedHours: missing.estimatedHours,
      steps: missing.learningSteps,
      targetDate,
      note,
    });
  }

  const deadlineIso =
    validDeadline && urgency !== "expired" && daysRemaining !== null
      ? isoDate(validDeadline)
      : null;
  const checklist: PrepChecklistItem[] = [];

  checklist.push({
    id: "tailor-resume",
    title: "Tailor your resume to this opportunity",
    description:
      matchedSkills.length > 0
        ? `Highlight your existing strengths: ${matchedSkills.map((item) => item.skill).join(", ")}.`
        : "Add the most relevant projects and skills from the listing to your resume.",
    priority: urgency === "critical" || urgency === "expired" ? "high" : "medium",
    dueDate: deadlineIso,
  });

  const documents = parseStringList(opportunity.requiredDocuments);
  if (documents.length > 0) {
    checklist.push({
      id: "collect-documents",
      title: "Collect required documents",
      description: `Prepare: ${documents.join(", ")}.`,
      priority: urgency === "critical" ? "high" : "medium",
      dueDate: deadlineIso,
    });
  }

  for (const item of roadmap) {
    if (urgency === "critical" && item.importance === "low") continue;
    checklist.push({
      id: `learn-${item.skill.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      title: `Learn ${item.skill}`,
      description: item.steps[0],
      priority: item.importance,
      relatedSkill: item.skill,
      dueDate: item.targetDate,
    });
  }

  checklist.push({
    id: "submit-application",
    title: "Submit the application before the deadline",
    description:
      deadlineIso && daysRemaining !== null
        ? `Deadline is in ${formatDays(daysRemaining)}. Submit a day early to leave time for fixes.`
        : urgency === "expired"
          ? "The saved deadline has passed. Confirm whether late applications are accepted before spending more time."
          : "No deadline is saved. Confirm the closing date on the source page.",
    priority: urgency === "critical" || urgency === "expired" ? "high" : "medium",
    dueDate:
      deadlineIso && daysRemaining !== null
        ? isoDate(new Date(validDeadline!.getTime() - 86_400_000))
        : null,
  });

  let summary: string;
  if (requiredSkills.length === 0) {
    summary = "No required skills were detected in the saved listing text. Add required skills to get a gap analysis.";
  } else if (missingSkills.length === 0) {
    summary = `All ${requiredSkills.length} detected required skills are already on your profile.`;
  } else {
    const high = missingSkills.filter((item) => item.importance === "high").length;
    summary = `${missingSkills.length} of ${requiredSkills.length} required skills are missing${high > 0 ? ` (${high} high priority)` : ""}.`;
  }

  return {
    requiredSkills,
    matchedSkills,
    missingSkills,
    existingSkills,
    roadmap,
    checklist,
    urgency,
    daysRemaining,
    summary,
  };
}
