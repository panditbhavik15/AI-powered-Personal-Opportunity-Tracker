// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { readSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveProfileAction } from "@/lib/actions/profile";
import { parseStringList } from "@/lib/fit-score";
import type { RemotePreferenceValue } from "@/lib/validators/profile";
import type { CategoryValue } from "@/lib/validators/opportunity";
import { CATEGORY_VALUES } from "@/lib/validators/opportunity";
import {
  formatCertificationLines,
  formatEducationLines,
  formatExperienceLines,
  formatProjectLines,
} from "@/lib/resume/sections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile — OpportunityOS",
  description:
    "Store your degree, skills, interests, goals, preferences, and resume details for personalized opportunity insights.",
};

export default async function ProfilePage() {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }

  const profile = process.env.DATABASE_URL
    ? await db.userProfile.findUnique({ where: { userId: session.userId } })
    : null;

  const allowedCategories = new Set<string>(CATEGORY_VALUES);
  const preferredCategories = Array.isArray(profile?.preferredCategories)
    ? (profile!.preferredCategories as unknown[]).filter(
        (item): item is CategoryValue =>
          typeof item === "string" && allowedCategories.has(item),
      )
    : [];

  const initialValues = profile
    ? {
        skills: parseStringList(profile.skills).join(", "),
        graduationYear: profile.graduationYear
          ? String(profile.graduationYear)
          : "",
        location: profile.location ?? "",
        remotePreference:
          (profile.remotePreference as RemotePreferenceValue) ?? "ANY",
        interests: parseStringList(profile.interests).join(", "),
        degree: profile.degree ?? "",
        college: profile.college ?? "",
        cgpa: profile.cgpa != null ? String(profile.cgpa) : "",
        careerGoals: profile.careerGoals ?? "",
        preferredCategories,
        resumeUrl: profile.resumeUrl ?? "",
        portfolioUrl: profile.portfolioUrl ?? "",
        education: formatEducationLines(profile.education),
        experience: formatExperienceLines(profile.experience),
        projects: formatProjectLines(profile.projects),
        certifications: formatCertificationLines(profile.certifications),
      }
    : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Profile
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            OpportunityOS uses these values for eligibility checks, skill gap
            analysis, fit scores, and match recommendations. You can edit any
            field manually at any time.
          </p>
        </div>
        <Link
          href="/resume"
          className="rounded-md bg-accent-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-500"
        >
          Import from resume PDF
        </Link>
      </div>

      {profile?.resumeFileName && (
        <p
          role="note"
          className="rounded-lg border border-base-200 bg-base-50 px-4 py-2.5 text-xs text-base-600 dark:border-base-800 dark:bg-base-950 dark:text-base-300"
        >
          Last resume parsed: <span className="font-medium">{profile.resumeFileName}</span>
          {profile.resumeParsedAt
            ? ` on ${profile.resumeParsedAt.toISOString().slice(0, 10)}`
            : ""}
          . Your original PDF is not stored by the app.
        </p>
      )}

      <ProfileForm action={saveProfileAction} initialValues={initialValues} />
    </div>
  );
}
