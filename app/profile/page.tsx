// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { readSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveProfileAction } from "@/lib/actions/profile";
import { parseStringList } from "@/lib/fit-score";
import type { RemotePreferenceValue } from "@/lib/validators/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile — OpportunityOS",
  description: "Store your skills, graduation year, locations, and interests.",
};

export default async function ProfilePage() {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }

  const profile = process.env.DATABASE_URL
    ? await db.userProfile.findUnique({ where: { userId: session.userId } })
    : null;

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
      }
    : undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-2">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
          Profile
        </h1>
        <p className="mt-1 text-sm text-base-600 dark:text-base-300">
          OpportunityOS uses these values to show a fit score on each
          opportunity page. The score is a guide only.
        </p>
      </div>

      <ProfileForm action={saveProfileAction} initialValues={initialValues} />
    </div>
  );
}
