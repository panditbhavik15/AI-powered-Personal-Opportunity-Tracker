// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Maps validated resume-parsing output to editable profile form values.

import type { ResumeProfileData } from "@/lib/ai/resume-schema";
import {
  formatCertificationLines,
  formatEducationLines,
  formatExperienceLines,
  formatProjectLines,
} from "@/lib/resume/sections";

export interface ResumeProfileSeed {
  degree: string;
  college: string;
  graduationYear: string;
  cgpa: string;
  skills: string;
  interests: string;
  careerGoals: string;
  location: string;
  preferredCategories: string[];
  resumeUrl: string;
  portfolioUrl: string;
  education: string;
  experience: string;
  projects: string;
  certifications: string;
}

function joinList(values: string[]): string {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const value = raw.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result.join(", ");
}

export function resumeProfileToFormSeed(
  data: ResumeProfileData,
): ResumeProfileSeed {
  const portfolioUrl =
    data.links.portfolio ?? data.links.github ?? data.links.website ?? "";
  return {
    degree: data.degree ?? "",
    college: data.college ?? "",
    graduationYear: data.graduationYear != null ? String(data.graduationYear) : "",
    cgpa: data.cgpa != null ? String(data.cgpa) : "",
    skills: joinList(data.skills),
    interests: joinList(data.interests),
    careerGoals: data.careerGoals ?? data.summary ?? "",
    location: data.preferredLocation ?? "",
    preferredCategories: [],
    resumeUrl: "",
    portfolioUrl,
    education: formatEducationLines(data.education),
    experience: formatExperienceLines(data.experience),
    projects: formatProjectLines(data.projects),
    certifications: formatCertificationLines(data.certifications),
  };
}
