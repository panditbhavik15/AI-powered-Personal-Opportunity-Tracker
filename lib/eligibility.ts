// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Smart eligibility checker.
// Extracts conditions from the saved eligibility text and compares each one
// against the profile. It never assumes a condition is met when the profile
// lacks the needed information: those conditions are NEEDS_VERIFICATION.

export type EligibilityOverall = "ELIGIBLE" | "INELIGIBLE" | "NEEDS_VERIFICATION";
export type ConditionStatus = "met" | "not_met" | "needs_verification";

export type EligibilityRequirementType =
  | "open_to_all"
  | "graduation_year"
  | "degree"
  | "field_of_study"
  | "cgpa"
  | "experience"
  | "student_status"
  | "other";

export interface EligibilityProfile {
  graduationYear?: number | null;
  degree?: string | null;
  college?: string | null;
  cgpa?: number | null;
  skills?: string[];
  interests?: string[];
  careerGoals?: string | null;
  location?: string | null;
}

export interface ExtractedRequirement {
  key: string;
  type: EligibilityRequirementType;
  requirement: string;
  evidence: string;
}

export interface EligibilityCondition {
  id: string;
  type: EligibilityRequirementType;
  requirement: string;
  evidence: string;
  status: ConditionStatus;
  explanation: string;
  missingProfileFields: string[];
}

export interface EligibilityResult {
  status: EligibilityOverall;
  summary: string;
  conditions: EligibilityCondition[];
  counts: { met: number; notMet: number; needsVerification: number };
}

const YEAR_RE = /\b(19|20)\d{2}\b/g;

const DEGREE_GROUPS: Array<{ id: string; label: string; pattern: RegExp; family: "bachelor" | "master" | "doctorate" | "other" }> = [
  { id: "btech", label: "B.Tech / B.E.", pattern: /\b(?:b\.?\s?tech|b\.?\s?e\.?|bachelor(?:'s)?\s+of\s+(?:technology|engineering)|beng)\b/i, family: "bachelor" },
  { id: "bsc", label: "B.Sc.", pattern: /\b(?:b\.?\s?sc\.?|bachelor(?:'s)?\s+of\s+science)\b/i, family: "bachelor" },
  { id: "bca", label: "BCA", pattern: /\bbca\b|\bbachelor(?:'s)?\s+of\s+computer\s+applications?\b/i, family: "bachelor" },
  { id: "bcom", label: "B.Com.", pattern: /\b(?:b\.?\s?com\.?|bachelor(?:'s)?\s+of\s+commerce)\b/i, family: "bachelor" },
  { id: "ba", label: "B.A.", pattern: /\b(?:b\.?\s?a\.?|bachelor(?:'s)?\s+of\s+arts)\b/i, family: "bachelor" },
  { id: "barch", label: "B.Arch.", pattern: /\b(?:b\.?\s?arch\.?|bachelor(?:'s)?\s+of\s+architecture)\b/i, family: "bachelor" },
  { id: "bachelor", label: "Bachelor's degree", pattern: /\b(?:bachelor(?:'s)?(?:\s+degree)?|undergraduate\s+degree)\b/i, family: "bachelor" },
  { id: "mtech", label: "M.Tech / M.E.", pattern: /\b(?:m\.?\s?tech|m\.?\s?e\.?|master(?:'s)?\s+of\s+(?:technology|engineering))\b/i, family: "master" },
  { id: "msc", label: "M.Sc.", pattern: /\b(?:m\.?\s?sc\.?|master(?:'s)?\s+of\s+science)\b/i, family: "master" },
  { id: "mca", label: "MCA", pattern: /\bmca\b|\bmaster(?:'s)?\s+of\s+computer\s+applications?\b/i, family: "master" },
  { id: "mba", label: "MBA", pattern: /\bmba\b|\bmaster(?:'s)?\s+of\s+business\s+administration\b/i, family: "master" },
  { id: "ma", label: "M.A.", pattern: /\b(?:m\.?\s?a\.?|master(?:'s)?\s+of\s+arts)\b/i, family: "master" },
  { id: "master", label: "Master's degree", pattern: /\b(?:master(?:'s)?(?:\s+degree)?|postgraduate\s+degree)\b/i, family: "master" },
  { id: "phd", label: "PhD / Doctorate", pattern: /\b(?:ph\.?\s?d\.?|doctorate|doctoral)\b/i, family: "doctorate" },
  { id: "diploma", label: "Diploma", pattern: /\bdiploma\b/i, family: "other" },
];

const FIELD_GROUPS: Array<{ id: string; label: string; pattern: RegExp }> = [
  { id: "computer-science", label: "Computer Science", pattern: /\b(?:computer\s+science|cse|cs)\b/i },
  { id: "information-technology", label: "Information Technology", pattern: /\b(?:information\s+technology|it)\b/i },
  { id: "electronics", label: "Electronics", pattern: /\b(?:electronics(?:\s+and\s+communication)?|ece|eee)\b/i },
  { id: "electrical", label: "Electrical Engineering", pattern: /\b(?:electrical\s+engineering|electrical)\b/i },
  { id: "mechanical", label: "Mechanical Engineering", pattern: /\b(?:mechanical(?:\s+engineering)?)\b/i },
  { id: "civil", label: "Civil Engineering", pattern: /\b(?:civil(?:\s+engineering)?)\b/i },
  { id: "chemical", label: "Chemical Engineering", pattern: /\b(?:chemical(?:\s+engineering)?)\b/i },
  { id: "data-science", label: "Data Science", pattern: /\bdata\s+science\b/i },
  { id: "ai-ml", label: "AI / Machine Learning", pattern: /\b(?:artificial\s+intelligence|machine\s+learning|ai\s*\/\s*ml|ai|ml)\b/i },
  { id: "mathematics", label: "Mathematics", pattern: /\b(?:mathematics|maths|math)\b/i },
  { id: "physics", label: "Physics", pattern: /\bphysics\b/i },
  { id: "commerce", label: "Commerce", pattern: /\bcommerce\b/i },
  { id: "management", label: "Management / Business", pattern: /\b(?:management|business|commerce|b\.?\s?com)\b/i },
  { id: "biotech", label: "Biotechnology", pattern: /\b(?:biotechnology|biotech|biology)\b/i },
  { id: "design", label: "Design", pattern: /\b(?:design|hci|human[- ]computer interaction)\b/i },
];

function cleanSentence(raw: string): string {
  return raw
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitEligibilitySentences(text: string): string[] {
  const pieces = (text ?? "")
    .replace(/\r/g, "\n")
    .split(/\n+|(?<=[.!?;])\s+/)
    .map(cleanSentence)
    .filter(Boolean);
  // Avoid duplicate quotes while keeping order.
  const seen = new Set<string>();
  return pieces.filter((piece) => {
    const key = piece.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function hasProfileInfo(profile: EligibilityProfile | null | undefined): boolean {
  if (!profile) return false;
  return (
    profile.graduationYear != null ||
    Boolean(profile.degree?.trim()) ||
    Boolean(profile.college?.trim()) ||
    profile.cgpa != null ||
    Boolean(profile.location?.trim()) ||
    Boolean(profile.careerGoals?.trim()) ||
    (profile.skills?.length ?? 0) > 0 ||
    (profile.interests?.length ?? 0) > 0
  );
}

function extractYears(sentence: string): number[] {
  const years = new Set<number>();
  for (const match of sentence.matchAll(YEAR_RE)) {
    years.add(Number(match[0]));
  }
  // Expand simple ranges such as "2026-2028" so every batch in range matches.
  const rangeRe = /\b((?:19|20)\d{2})\s*(?:-|–|—|to)\s*((?:19|20)\d{2})\b/gi;
  for (const match of sentence.matchAll(rangeRe)) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (end > start && end - start <= 10) {
      for (let year = start; year <= end; year += 1) years.add(year);
    }
  }
  return [...years].sort((a, b) => a - b);
}

function uniq<T>(items: T[]): T[] {
  return [...new Set(items)];
}

/** Extracts raw eligibility conditions with their source quotes. */
export function extractEligibilityRequirements(
  eligibilityText: string | null | undefined,
): ExtractedRequirement[] {
  const text = (eligibilityText ?? "").trim();
  if (!text) return [];
  const sentences = splitEligibilitySentences(text);
  const requirements: ExtractedRequirement[] = [];
  const seen = new Set<string>();

  function add(
    type: EligibilityRequirementType,
    key: string,
    requirement: string,
    evidence: string,
  ) {
    const dedupe = `${type}:${key}`;
    if (seen.has(dedupe)) return;
    seen.add(dedupe);
    requirements.push({ key: dedupe, type, requirement, evidence });
  }

  for (const sentence of sentences) {
    let matched = false;

    if (/\b(?:open to all|anyone (?:can|may) apply|no (?:specific )?(?:eligibility|restrictions?)|all students (?:are )?(?:welcome|eligible))\b/i.test(sentence)) {
      add("open_to_all", "open", "Open to all applicants", sentence);
      matched = true;
    }

    const years = extractYears(sentence);
    const yearContext = /\b(?:graduat\w*|final[- ]year|pre[- ]final|penultimate|batch|class of|passing out|passout|degree completion|year of study)\b/i.test(sentence);
    if (years.length > 0 && yearContext) {
      add("graduation_year", years.join(","), `Graduation year: ${years.join(", ")}`, sentence);
      matched = true;
    }

    const degreeMatches = DEGREE_GROUPS.filter((group) => group.pattern.test(sentence));
    if (degreeMatches.length > 0) {
      const uniqueDegrees = degreeMatches.filter(
        (group) => !degreeMatches.some((other) => other.id !== group.id && other.family === group.family && other.id === "bachelor") ||
          group.id === "bachelor",
      );
      const labels = uniq(uniqueDegrees.map((group) => group.label));
      add("degree", uniqueDegrees.map((group) => group.id).join(","), `Degree: ${labels.join(" or ")}`, sentence);
      matched = true;
    }

    const fieldMatches = FIELD_GROUPS.filter((group) => group.pattern.test(sentence));
    const fieldContext = /\b(?:field|branch|discipline|degree in|students in|background in|major|specialization|related)\b/i.test(sentence);
    if (fieldMatches.length > 0 && fieldContext) {
      add(
        "field_of_study",
        fieldMatches.map((group) => group.id).join(","),
        `Field of study: ${uniq(fieldMatches.map((group) => group.label)).join(" or ")}`,
        sentence,
      );
      matched = true;
    }

    const cgpaMatch =
      /\b(?:cgpa|gpa)\b(?:\s+(?:of|is|should|must|be|at|least|minimum|above|over|a|score|grade|point|equal|to))*\s*[:=]?\s*(\d{1,2}(?:\.\d+)?)\s*(?:\/\s*(\d{1,2}(?:\.\d+)?)|%)?/i.exec(sentence) ??
      /\b(?:minimum|at least|>=|above|over)\s+(?:a\s+)?(\d{1,2}(?:\.\d+)?)\s*(?:\/\s*(\d{1,2}(?:\.\d+)?)|%)?\s*(?:cgpa|gpa|aggregate|marks|percentage)\b/i.exec(sentence) ??
      /(\d{1,2}(?:\.\d+)?)\s*(?:\/\s*(\d{1,2}(?:\.\d+)?)|%)?\s*(?:cgpa|gpa)\b/i.exec(sentence);
    if (cgpaMatch) {
      const threshold = Number(cgpaMatch[1]);
      const scale = cgpaMatch[2] ? Number(cgpaMatch[2]) : null;
      const percent = /%|percentage|marks/i.test(cgpaMatch[0]) || /percentage|marks/i.test(sentence);
      const key = percent ? `percent:${threshold}` : `${threshold}:${scale ?? "any"}`;
      add(
        "cgpa",
        key,
        percent
          ? `Minimum ${threshold}%`
          : `Minimum CGPA ${threshold}${scale ? `/${scale}` : ""}`,
        sentence,
      );
      matched = true;
    }

    const expPatterns = [
      /\b(\d+)\s*(?:\+|plus)?\s*(?:-|–|to)\s*(\d+)?\s*(?:years?|yrs?)?\s*(?:of\s+)?(?:relevant\s+|full[- ]time\s+)?(?:work\s+)?experience\b/i,
      /\b(?:minimum|at least|over|more than)\s+(\d+)\s*(?:\+|plus)?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:relevant\s+|full[- ]time\s+)?(?:work\s+)?experience\b/i,
      /\b(\d+)\s*(?:\+|plus)?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:relevant\s+|full[- ]time\s+)?(?:work\s+)?experience\b/i,
      /\bexperience\s*(?:required|needed|:)?\s*(?:of\s+)?(\d+)\s*(?:\+|plus)?\s*(?:years?|yrs?)/i,
      /\b(?:freshers?|no prior experience|no experience|zero experience)\b/i,
    ];
    for (const pattern of expPatterns) {
      const match = pattern.exec(sentence);
      if (match) {
        add("experience", match[0].toLowerCase(), `Experience: ${cleanSentence(match[0])}`, sentence);
        matched = true;
        break;
      }
    }

    const finalYear = /\b(?:final[- ]year|pre[- ]final|penultimate|graduating (?:in|year)|currently (?:enrolled|pursuing|studying))\b/i.test(sentence);
    if (finalYear && years.length === 0) {
      const key = /currently (?:enrolled|pursuing|studying)/i.test(sentence) ? "enrolled" : "final-year";
      add("student_status", key, key === "enrolled" ? "Currently enrolled student" : "Final-year student", sentence);
      matched = true;
    }

    if (!matched) {
      const looksLikeConstraint =
        /\b(?:only|must|eligible|eligibility|requirement|requires?|minimum|at least|allowed|open to|citizen|nationality|age|gender|women|female|male|domicile|residen\w*|work authori[sz]ation|visa|backlog|gap year|attempts?|relocat\w*)\b/i.test(sentence);
      if (looksLikeConstraint) {
        add("other", sentence.toLowerCase().slice(0, 80), "Additional condition (manual review)", sentence);
      } else {
        // Keep unclassified sentences visible so nothing is silently ignored.
        add("other", sentence.toLowerCase().slice(0, 80), "General eligibility statement (manual review)", sentence);
      }
    }
  }

  return requirements;
}

function degreeProfileMatches(profileDegree: string, requiredIds: string[]): boolean {
  const profileGroups = DEGREE_GROUPS.filter((group) => group.pattern.test(profileDegree));
  if (profileGroups.length === 0) {
    const normalizedDegree = profileDegree.toLowerCase().replace(/[^a-z0-9]/g, "");
    return requiredIds.some((id) => {
      const group = DEGREE_GROUPS.find((item) => item.id === id);
      if (!group) return false;
      const label = group.label.toLowerCase().replace(/[^a-z0-9]/g, "");
      return normalizedDegree.includes(label);
    });
  }
  const profileFamilies = new Set(profileGroups.map((group) => group.family));
  const profileIds = new Set(profileGroups.map((group) => group.id));
  return requiredIds.some((id) => {
    const required = DEGREE_GROUPS.find((group) => group.id === id);
    if (!required) return false;
    if (profileIds.has(id)) return true;
    // A generic "bachelor" requirement accepts any bachelor's degree.
    return (required.id === "bachelor" && profileFamilies.has("bachelor")) ||
      (required.id === "master" && profileFamilies.has("master"));
  });
}

function fieldProfileMatches(profileDegree: string, requiredIds: string[]): boolean {
  const profileFields = FIELD_GROUPS.filter((group) => group.pattern.test(profileDegree));
  const profileIds = new Set(profileFields.map((group) => group.id));
  return requiredIds.some((id) => profileIds.has(id));
}

function conditionStatus(value: ConditionStatus): string {
  if (value === "met") return "met";
  if (value === "not_met") return "not_met";
  return "needs_verification";
}

/**
 * Extracts each eligibility requirement and checks it against the profile.
 * Missing profile data always becomes NEEDS_VERIFICATION, never ELIGIBLE.
 */
export function evaluateEligibility(
  profile: EligibilityProfile | null | undefined,
  eligibilityText: string | null | undefined,
  now: Date = new Date(),
): EligibilityResult {
  const text = (eligibilityText ?? "").trim();
  const requirements = extractEligibilityRequirements(text);
  const conditions: EligibilityCondition[] = [];

  if (requirements.length === 0) {
    conditions.push({
      id: "missing-eligibility",
      type: "other",
      requirement: "Eligibility details were not saved for this opportunity",
      evidence: text || "No eligibility text is saved.",
      status: "needs_verification",
      explanation: "Add or check the eligibility text on the source page before you assume you can apply.",
      missingProfileFields: [],
    });
  }

  for (const requirement of requirements) {
    let status: ConditionStatus = "needs_verification";
    let explanation = "";
    let missing: string[] = [];

    if (requirement.type === "open_to_all") {
      if (hasProfileInfo(profile)) {
        status = "met";
        explanation = "The listing states that it is open to all applicants; no specific profile condition is required.";
      } else {
        missing = ["profile details"];
        explanation = "Add at least one profile detail (for example degree or graduation year) so the check can be recorded.";
      }
    } else if (requirement.type === "graduation_year") {
      const years = requirement.key
        .replace(/^graduation_year:/, "")
        .split(",")
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isFinite(value));
      if (profile?.graduationYear == null) {
        missing = ["graduationYear"];
        explanation = `The listing asks for graduation year ${years.join(" or ")}. Add your graduation year to verify this.`;
      } else if (years.includes(profile.graduationYear)) {
        status = "met";
        explanation = `Your graduation year (${profile.graduationYear}) is in the accepted list (${years.join(", ")}).`;
      } else {
        status = "not_met";
        explanation = `Your graduation year (${profile.graduationYear}) is not in the accepted list (${years.join(", ")}).`;
      }
    } else if (requirement.type === "degree") {
      const ids = requirement.key.replace(/^degree:/, "").split(",").map((value) => value.trim());
      if (!profile?.degree?.trim()) {
        missing = ["degree"];
        explanation = "The listing asks for a specific degree. Add your degree to verify this.";
      } else if (degreeProfileMatches(profile.degree, ids)) {
        status = "met";
        explanation = `Your degree (${profile.degree}) matches the requested degree requirement.`;
      } else {
        status = "not_met";
        explanation = `Your degree (${profile.degree}) does not match the requested degree (${ids.join(" or ")}).`;
      }
    } else if (requirement.type === "field_of_study") {
      const ids = requirement.key.replace(/^field_of_study:/, "").split(",").map((value) => value.trim());
      if (!profile?.degree?.trim()) {
        missing = ["degree"];
        explanation = "The listing asks for a field of study. Add your degree and branch to verify this.";
      } else if (fieldProfileMatches(profile.degree, ids)) {
        status = "met";
        explanation = `Your degree (${profile.degree}) includes a matching field of study.`;
      } else if (/\brelated\b|\bor equivalent\b/i.test(requirement.evidence)) {
        explanation = `Your degree (${profile.degree}) did not match the named fields, but the listing allows a related field. Verify this manually.`;
        missing = ["field of study confirmation"];
      } else {
        status = "not_met";
        explanation = `Your degree (${profile.degree}) does not show the requested field of study (${ids.join(" or ")}).`;
      }
    } else if (requirement.type === "cgpa") {
      const percent = /%\s*$/.test(requirement.requirement);
      const numeric = /(\d+(?:\.\d+)?)/.exec(requirement.requirement);
      const threshold = numeric ? Number(numeric[1]) : NaN;
      const scaleMatch = /\/\s*(\d+(?:\.\d+)?)/.exec(requirement.requirement);
      const scale = scaleMatch ? Number(scaleMatch[1]) : null;
      if (profile?.cgpa == null || !Number.isFinite(profile.cgpa)) {
        missing = ["cgpa"];
        explanation = `The listing asks for ${requirement.requirement.toLowerCase()}. Add your CGPA to verify this.`;
      } else if (percent) {
        missing = ["percentage or CGPA scale"];
        explanation = `The listing uses a percentage requirement (${threshold}%). Your profile stores CGPA (${profile.cgpa}); verify the conversion or scale manually.`;
      } else if (scale != null && profile.cgpa > scale) {
        missing = ["CGPA scale"];
        explanation = `The listing uses a ${scale}-point CGPA scale with minimum ${threshold}. Your profile CGPA (${profile.cgpa}) appears to use a different scale; verify it manually.`;
      } else if (profile.cgpa >= threshold) {
        status = "met";
        explanation = `Your CGPA (${profile.cgpa}) meets the minimum of ${threshold}${scale ? `/${scale}` : ""}.`;
      } else {
        status = "not_met";
        explanation = `Your CGPA (${profile.cgpa}) is below the minimum of ${threshold}${scale ? `/${scale}` : ""}.`;
      }
    } else if (requirement.type === "experience") {
      missing = ["years of experience"];
      explanation = "The listing asks for work experience, but the profile does not record years of experience. Verify this requirement manually.";
    } else if (requirement.type === "student_status") {
      if (/enrolled|pursuing|studying/i.test(requirement.requirement)) {
        missing = ["enrollment status"];
        explanation = "The listing requires current enrollment. The profile does not record enrollment status, so verify it manually.";
      } else if (profile?.graduationYear == null) {
        missing = ["graduationYear"];
        explanation = "The listing asks for final-year students. Add your graduation year to verify this.";
      } else {
        const currentYear = now.getFullYear();
        if (profile.graduationYear === currentYear || profile.graduationYear === currentYear + 1) {
          status = "met";
          explanation = `Your graduation year (${profile.graduationYear}) is consistent with final-year eligibility in ${currentYear}.`;
        } else {
          status = "not_met";
          explanation = `The listing asks for final-year students. Your graduation year (${profile.graduationYear}) is not ${currentYear} or ${currentYear + 1}.`;
        }
      }
    } else {
      missing = ["manual verification"];
      explanation = "This condition is not a structured rule the checker can compare. Read the quoted requirement and verify it manually.";
    }

    conditions.push({
      id: requirement.key,
      type: requirement.type,
      requirement: requirement.requirement,
      evidence: requirement.evidence,
      status: conditionStatus(status) as ConditionStatus,
      explanation,
      missingProfileFields: missing,
    });
  }

  const counts = {
    met: conditions.filter((item) => item.status === "met").length,
    notMet: conditions.filter((item) => item.status === "not_met").length,
    needsVerification: conditions.filter((item) => item.status === "needs_verification").length,
  };

  let status: EligibilityOverall = "ELIGIBLE";
  let summary = "";
  if (counts.notMet > 0) {
    status = "INELIGIBLE";
    summary = `Ineligible: ${counts.notMet} of ${conditions.length} conditions ${counts.notMet === 1 ? "does" : "do"} not match your profile.`;
  } else if (counts.needsVerification > 0) {
    status = "NEEDS_VERIFICATION";
    summary = `Needs verification: ${counts.needsVerification} of ${conditions.length} conditions need more profile information or manual review.`;
  } else {
    summary = `Eligible: all ${conditions.length} stated conditions match your profile.`;
  }

  return { status, summary, conditions, counts };
}
