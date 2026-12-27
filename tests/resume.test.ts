// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { describe, expect, it, vi } from "vitest";
import {
  MAX_RESUME_BYTES,
  sanitizeFileName,
  validateResumeFile,
} from "@/lib/resume/file";
import { extractResumeText } from "@/lib/resume/extract";
import {
  extractResumeProfile,
} from "@/lib/ai/extract-resume";
import { resumeProfileSchema, type ResumeProfileData } from "@/lib/ai/resume-schema";
import { resumeProfileToFormSeed } from "@/lib/resume/profile-mapping";
import {
  formatCertificationLines,
  formatEducationLines,
  formatExperienceLines,
  formatProjectLines,
  parseCertificationLines,
  parseEducationLines,
  parseExperienceLines,
  parseProjectLines,
} from "@/lib/resume/sections";
import {
  extractProfileFormInput,
  profileSchema,
} from "@/lib/validators/profile";
import {
  ProviderError,
  type ProviderRequest,
  type ProviderResponse,
} from "@/lib/ai/provider";

function pdfBytes(extra = "1.4"): Uint8Array {
  return new TextEncoder().encode(`%PDF-${extra}\n1 0 obj\n<<>>\nendobj\n%%EOF\n`);
}

function minimalPdf(text: string): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

function validResumeData(): ResumeProfileData {
  return {
    summary: "Computer science student who builds web applications.",
    degree: "B.Tech Computer Science",
    college: "Example Institute of Technology",
    graduationYear: 2027,
    cgpa: 8.6,
    skills: ["React", "TypeScript", "Python"],
    interests: ["AI", "Web Development"],
    careerGoals: "Frontend engineer building AI products",
    preferredLocation: "Bengaluru",
    education: [
      {
        degree: "B.Tech Computer Science",
        institution: "Example Institute of Technology",
        startYear: "2023",
        endYear: "2027",
        details: "CGPA 8.6",
      },
    ],
    experience: [
      {
        role: "Software Intern",
        organization: "Acme Labs",
        dates: "Jun 2026 - Aug 2026",
        description: "Built dashboard features in React.",
      },
    ],
    projects: [
      {
        name: "Campus Marketplace",
        technologies: "React, Node.js",
        description: "Marketplace for students.",
      },
    ],
    certifications: [
      { name: "Machine Learning Specialization", issuer: "Coursera", year: "2026" },
    ],
    links: {
      portfolio: "https://portfolio.example",
      linkedin: null,
      github: "https://github.com/example",
      website: null,
    },
  };
}

describe("resume file validation", () => {
  it("accepts a valid PDF and sanitizes the file name", () => {
    const result = validateResumeFile({
      name: "../../My Resume 2027.PDF",
      type: "application/pdf",
      bytes: pdfBytes(),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.fileName).toBe("My Resume 2027.PDF");
    }
    expect(sanitizeFileName("..\\..\\evil<>name.pdf")).toBe("evil__name.pdf");
  });

  it("rejects empty, oversized, wrong extension, wrong type, and bad signature", () => {
    expect(
      validateResumeFile({ name: "a.pdf", type: "application/pdf", bytes: new Uint8Array() }),
    ).toMatchObject({ ok: false, reason: "empty" });
    const big = new Uint8Array(MAX_RESUME_BYTES + 1);
    big.set(new TextEncoder().encode("%PDF-"), 0);
    expect(
      validateResumeFile({ name: "a.pdf", type: "application/pdf", bytes: big }),
    ).toMatchObject({ ok: false, reason: "too-large" });
    expect(
      validateResumeFile({ name: "a.txt", type: "application/pdf", bytes: pdfBytes() }),
    ).toMatchObject({ ok: false, reason: "invalid-extension" });
    expect(
      validateResumeFile({ name: "a.pdf", type: "image/png", bytes: pdfBytes() }),
    ).toMatchObject({ ok: false, reason: "invalid-type" });
    expect(
      validateResumeFile({
        name: "a.pdf",
        type: "application/pdf",
        bytes: new TextEncoder().encode("not a pdf at all"),
      }),
    ).toMatchObject({ ok: false, reason: "invalid-signature" });
    expect(
      validateResumeFile({ name: "   ", type: "application/pdf", bytes: pdfBytes() }),
    ).toMatchObject({ ok: false, reason: "invalid-name" });
  });
});

describe("resume text extraction", () => {
  it("extracts text from a real PDF with the unpdf extractor", async () => {
    const result = await extractResumeText(
      minimalPdf("Jane Doe - B.Tech Computer Science - Skills: React Python"),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.pageCount).toBe(1);
      expect(result.text).toContain("Jane Doe");
      expect(result.text).toContain("React");
    }
  });

  it("extracts text, merges pages, normalizes whitespace, and caps length", async () => {
    const result = await extractResumeText(pdfBytes(), {
      extractor: async () => ({ totalPages: 2, text: ["Page one   \r\n", "Page two"] }),
      maxChars: 1000,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.pageCount).toBe(2);
      expect(result.text).toContain("Page one");
      expect(result.text).toContain("Page two");
      expect(result.truncated).toBe(false);
    }
    const capped = await extractResumeText(pdfBytes(), {
      extractor: async () => ({ totalPages: 1, text: "a".repeat(50) }),
      maxChars: 10,
    });
    expect(capped).toMatchObject({ ok: true, truncated: true });
  });

  it("returns typed errors for empty, scanned, encrypted, and broken PDFs", async () => {
    const empty = await extractResumeText(pdfBytes(), {
      extractor: async () => ({ totalPages: 1, text: "   " }),
    });
    expect(empty).toMatchObject({ ok: false, reason: "empty-text" });
    const encrypted = await extractResumeText(pdfBytes(), {
      extractor: async () => {
        throw new Error("Password required to open PDF");
      },
    });
    expect(encrypted).toMatchObject({ ok: false, reason: "encrypted" });
    const broken = await extractResumeText(pdfBytes(), {
      extractor: async () => {
        throw new Error("Invalid PDF structure");
      },
    });
    expect(broken).toMatchObject({ ok: false, reason: "extraction-failed" });
  });
});

describe("resume AI schema and extraction", () => {
  it("validates a complete profile and rejects missing or extra keys", () => {
    const parsed = resumeProfileSchema.safeParse(validResumeData());
    expect(parsed.success).toBe(true);
    const extra = { ...validResumeData(), extra: true };
    expect(resumeProfileSchema.safeParse(extra).success).toBe(false);
    const missing = { ...validResumeData() } as Record<string, unknown>;
    delete missing.skills;
    expect(resumeProfileSchema.safeParse(missing).success).toBe(false);
    const withArrayTech = validResumeData();
    (withArrayTech.projects[0] as { technologies: unknown }).technologies = ["React", "Node.js"];
    const coerced = resumeProfileSchema.safeParse(withArrayTech);
    expect(coerced.success).toBe(true);
    if (coerced.success) {
      expect(coerced.data.projects[0].technologies).toBe("React, Node.js");
    }
  });

  it("extracts a validated profile with a mocked provider and logs metadata only", async () => {
    const complete = vi.fn(async (): Promise<ProviderResponse> => ({
      content: JSON.stringify(validResumeData()),
      model: "test-model",
      usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
    }));
    const logs: Array<Record<string, unknown>> = [];
    const result = await extractResumeProfile("Jane Doe\nSkills: React, TypeScript", {
      env: { NODE_ENV: "test" },
      complete,
      log: (event) => logs.push(event as unknown as Record<string, unknown>),
    });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.model).toBe("test-model");
      expect(result.data.skills).toEqual(["React", "TypeScript", "Python"]);
    }
    expect(logs[0]).toMatchObject({ outcome: "success", model: "test-model" });
    expect(JSON.stringify(logs)).not.toContain("Jane Doe");
  });

  it("requests provider-native JSON Schema output only when opted in", async () => {
    const complete = vi.fn(
      async (_request: ProviderRequest): Promise<ProviderResponse> => ({
        content: JSON.stringify(validResumeData()),
        model: "test-model",
      }),
    );
    await extractResumeProfile("Resume text", {
      env: { NODE_ENV: "test", AI_STRUCTURED_OUTPUT: "true" } as NodeJS.ProcessEnv,
      complete,
      log: () => undefined,
    });
    const request = complete.mock.calls[0][0];
    expect(request.responseFormat).toMatchObject({
      type: "json_schema",
      json_schema: { name: "resume_profile", strict: true },
    });

    const plain = vi.fn(
      async (_request: ProviderRequest): Promise<ProviderResponse> => ({
        content: JSON.stringify(validResumeData()),
        model: "test-model",
      }),
    );
    await extractResumeProfile("Resume text", {
      env: { NODE_ENV: "test" } as NodeJS.ProcessEnv,
      complete: plain,
      log: () => undefined,
    });
    expect(plain.mock.calls[0][0].responseFormat).toBeUndefined();
  });

  it("retries once on invalid JSON and on schema errors, then fails typed", async () => {
    const complete = vi
      .fn<() => Promise<ProviderResponse>>()
      .mockResolvedValueOnce({ content: "not json", model: "m" })
      .mockResolvedValueOnce({ content: JSON.stringify(validResumeData()), model: "m" });
    const success = await extractResumeProfile("Resume text", {
      env: { NODE_ENV: "test" } as NodeJS.ProcessEnv,
      complete,
      log: () => undefined,
    });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(success.ok).toBe(true);

    const invalid = vi.fn(async (): Promise<ProviderResponse> => ({
      content: JSON.stringify({ summary: "only one field" }),
      model: "m",
    }));
    const failed = await extractResumeProfile("Resume text", {
      env: { NODE_ENV: "test" } as NodeJS.ProcessEnv,
      complete: invalid,
      log: () => undefined,
    });
    expect(invalid).toHaveBeenCalledTimes(2);
    expect(failed).toMatchObject({ ok: false, reason: "schema-error", retried: true });
  });

  it("does not retry provider failures and rejects empty text", async () => {
    const complete = vi.fn(async (): Promise<ProviderResponse> => {
      throw new ProviderError("timeout", "The model took too long to answer.");
    });
    const timeout = await extractResumeProfile("Resume text", {
      env: { NODE_ENV: "test" } as NodeJS.ProcessEnv,
      complete,
      log: () => undefined,
    });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(timeout).toMatchObject({ ok: false, reason: "timeout", retried: false });

    const emptyComplete = vi.fn();
    const empty = await extractResumeProfile("   ", {
      env: { NODE_ENV: "test" } as NodeJS.ProcessEnv,
      complete: emptyComplete,
      log: () => undefined,
    });
    expect(empty).toMatchObject({ ok: false, reason: "empty-text" });
    expect(emptyComplete).not.toHaveBeenCalled();
  });
});

describe("resume profile mapping and section editing", () => {
  it("maps AI resume output to editable profile form values", () => {
    const seed = resumeProfileToFormSeed(validResumeData());
    expect(seed.degree).toBe("B.Tech Computer Science");
    expect(seed.college).toBe("Example Institute of Technology");
    expect(seed.graduationYear).toBe("2027");
    expect(seed.cgpa).toBe("8.6");
    expect(seed.skills).toBe("React, TypeScript, Python");
    expect(seed.portfolioUrl).toBe("https://portfolio.example");
    expect(seed.education).toContain("B.Tech Computer Science | Example Institute of Technology");
    expect(seed.experience).toContain("Software Intern | Acme Labs");
    expect(seed.projects).toContain("Campus Marketplace | React, Node.js");
    expect(seed.certifications).toContain("Machine Learning Specialization | Coursera | 2026");
  });

  it("round-trips section text formats and ignores blank lines", () => {
    const education = formatEducationLines([
      { degree: "B.Tech CSE", institution: "Example", startYear: "2023", endYear: "2027", details: "CGPA 8.6" },
    ]);
    expect(parseEducationLines(`${education}\n\n`)).toEqual([
      { degree: "B.Tech CSE", institution: "Example", startYear: "2023", endYear: "2027", details: "CGPA 8.6" },
    ]);
    const experience = formatExperienceLines([
      { role: "Intern", organization: "Acme", dates: "2026", description: "Built UI" },
    ]);
    expect(parseExperienceLines(experience)[0]).toEqual({
      role: "Intern",
      organization: "Acme",
      dates: "2026",
      description: "Built UI",
    });
    const projects = formatProjectLines([
      { name: "App", technologies: "React", description: "Demo" },
    ]);
    expect(parseProjectLines(projects)[0]).toEqual({
      name: "App",
      technologies: "React",
      description: "Demo",
    });
    const certs = formatCertificationLines([{ name: "Cert", issuer: "Issuer", year: "2026" }]);
    expect(parseCertificationLines(certs)[0]).toEqual({
      name: "Cert",
      issuer: "Issuer",
      year: "2026",
    });
  });

  it("validates extended profile fields and preserves the basic profile shape", () => {
    const basic = new FormData();
    basic.set("skills", "React, TypeScript");
    basic.set("graduationYear", "2027");
    basic.set("location", "Bengaluru");
    basic.set("remotePreference", "REMOTE");
    basic.set("interests", "AI, Hackathons");
    const parsedBasic = profileSchema.safeParse(extractProfileFormInput(basic));
    expect(parsedBasic.success).toBe(true);
    if (parsedBasic.success) {
      expect(parsedBasic.data).toEqual({
        skills: ["React", "TypeScript"],
        graduationYear: 2027,
        location: "Bengaluru",
        remotePreference: "REMOTE",
        interests: ["AI", "Hackathons"],
      });
    }

    const full = new FormData();
    full.set("skills", "React");
    full.set("degree", "B.Tech Computer Science");
    full.set("college", "Example Institute");
    full.set("cgpa", "8.6");
    full.set("careerGoals", "Build AI products");
    full.append("preferredCategories", "INTERNSHIP");
    full.append("preferredCategories", "HACKATHON");
    full.set("resumeUrl", "https://example.com/resume");
    full.set("portfolioUrl", "https://portfolio.example");
    full.set("education", "B.Tech CSE | Example | 2023 | 2027 | CGPA 8.6");
    const parsedFull = profileSchema.safeParse(extractProfileFormInput(full));
    expect(parsedFull.success).toBe(true);
    if (parsedFull.success) {
      expect(parsedFull.data.cgpa).toBe(8.6);
      expect(parsedFull.data.preferredCategories).toEqual(["INTERNSHIP", "HACKATHON"]);
      expect(parsedFull.data.education?.[0].institution).toBe("Example");
    }

    const bad = new FormData();
    bad.set("cgpa", "12");
    bad.set("resumeUrl", "javascript:alert(1)");
    bad.append("preferredCategories", "BOOTCAMP");
    const parsedBad = profileSchema.safeParse(extractProfileFormInput(bad));
    expect(parsedBad.success).toBe(false);
  });
});
