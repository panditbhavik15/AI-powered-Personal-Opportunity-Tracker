// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Editable text formats for the resume-derived profile sections.
// Each entry is one line, with pipe-separated columns. A plain line without a
// pipe is kept as the first column so users can add notes quickly.

export interface EducationEntry {
  degree: string;
  institution: string;
  startYear: string;
  endYear: string;
  details: string;
}

export interface ExperienceEntry {
  role: string;
  organization: string;
  dates: string;
  description: string;
}

export interface ProjectEntry {
  name: string;
  technologies: string;
  description: string;
}

export interface CertificationEntry {
  name: string;
  issuer: string;
  year: string;
}

export const SECTION_PLACEHOLDERS = {
  education: "B.Tech Computer Science | Example College | 2023 | 2027 | CGPA 8.6",
  experience: "Software Intern | Acme Labs | Jun 2026 - Aug 2026 | Built React dashboards",
  projects: "Campus Marketplace | React, Node.js | Student marketplace with listings",
  certifications: "Machine Learning Specialization | Coursera | 2026",
} as const;

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function part(parts: string[], index: number): string {
  return (parts[index] ?? "").trim();
}

export function parseEducationLines(value: string): EducationEntry[] {
  return splitLines(value).map((line) => {
    const parts = line.split("|");
    if (parts.length === 1) {
      return { degree: part(parts, 0), institution: "", startYear: "", endYear: "", details: "" };
    }
    return {
      degree: part(parts, 0),
      institution: part(parts, 1),
      startYear: part(parts, 2),
      endYear: part(parts, 3),
      details: parts.slice(4).join(" | ").trim(),
    };
  }).filter((entry) => entry.degree || entry.institution);
}

export function formatEducationLines(entries: unknown): string {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((raw) => {
      if (!raw || typeof raw !== "object") return "";
      const entry = raw as Partial<EducationEntry>;
      return [entry.degree, entry.institution, entry.startYear, entry.endYear, entry.details]
        .map((value) => (typeof value === "string" ? value.trim() : value != null ? String(value) : ""))
        .join(" | ")
        .replace(/(\s*\|\s*)+$/g, "");
    })
    .filter(Boolean)
    .join("\n");
}

export function parseExperienceLines(value: string): ExperienceEntry[] {
  return splitLines(value).map((line) => {
    const parts = line.split("|");
    if (parts.length === 1) {
      return { role: part(parts, 0), organization: "", dates: "", description: "" };
    }
    return {
      role: part(parts, 0),
      organization: part(parts, 1),
      dates: part(parts, 2),
      description: parts.slice(3).join(" | ").trim(),
    };
  }).filter((entry) => entry.role || entry.organization);
}

export function formatExperienceLines(entries: unknown): string {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((raw) => {
      if (!raw || typeof raw !== "object") return "";
      const entry = raw as Partial<ExperienceEntry>;
      return [entry.role, entry.organization, entry.dates, entry.description]
        .map((value) => (typeof value === "string" ? value.trim() : value != null ? String(value) : ""))
        .join(" | ")
        .replace(/(\s*\|\s*)+$/g, "");
    })
    .filter(Boolean)
    .join("\n");
}

export function parseProjectLines(value: string): ProjectEntry[] {
  return splitLines(value).map((line) => {
    const parts = line.split("|");
    if (parts.length === 1) {
      return { name: part(parts, 0), technologies: "", description: "" };
    }
    return {
      name: part(parts, 0),
      technologies: part(parts, 1),
      description: parts.slice(2).join(" | ").trim(),
    };
  }).filter((entry) => entry.name || entry.description);
}

export function formatProjectLines(entries: unknown): string {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((raw) => {
      if (!raw || typeof raw !== "object") return "";
      const entry = raw as Partial<ProjectEntry> & { tech?: unknown };
      const technologies = Array.isArray(entry.technologies)
        ? entry.technologies.join(", ")
        : typeof entry.technologies === "string"
          ? entry.technologies
          : Array.isArray(entry.tech)
            ? entry.tech.join(", ")
            : "";
      return [entry.name, technologies, entry.description]
        .map((value) => (typeof value === "string" ? value.trim() : value != null ? String(value) : ""))
        .join(" | ")
        .replace(/(\s*\|\s*)+$/g, "");
    })
    .filter(Boolean)
    .join("\n");
}

export function parseCertificationLines(value: string): CertificationEntry[] {
  return splitLines(value).map((line) => {
    const parts = line.split("|");
    if (parts.length === 1) {
      return { name: part(parts, 0), issuer: "", year: "" };
    }
    return {
      name: part(parts, 0),
      issuer: part(parts, 1),
      year: part(parts, 2),
    };
  }).filter((entry) => entry.name);
}

export function formatCertificationLines(entries: unknown): string {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((raw) => {
      if (!raw || typeof raw !== "object") return "";
      const entry = raw as Partial<CertificationEntry>;
      return [entry.name, entry.issuer, entry.year]
        .map((value) => (typeof value === "string" ? value.trim() : value != null ? String(value) : ""))
        .join(" | ")
        .replace(/(\s*\|\s*)+$/g, "");
    })
    .filter(Boolean)
    .join("\n");
}
