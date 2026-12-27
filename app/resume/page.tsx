// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ResumeUpload } from "@/components/resume-upload";
import { readSession } from "@/lib/auth";
import { isAiExtractionEnabled, isAiKeyConfigured } from "@/lib/ai/import-review";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Resume Import — OpportunityOS",
  description:
    "Upload a PDF resume to generate an editable profile with skills, education, experience, projects, and certifications.",
};

export default async function ResumePage() {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }
  const aiEnabled = isAiExtractionEnabled() && isAiKeyConfigured();

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Resume Intelligence
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Upload a PDF resume. The app validates the file, extracts its text,
            and uses the configured AI model to build an editable profile.
          </p>
        </div>
        <Link
          href="/profile"
          className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
        >
          Edit profile manually
        </Link>
      </div>

      <aside
        role="note"
        className="rounded-lg border border-base-200 bg-base-50 px-4 py-3 text-xs text-base-600 dark:border-base-800 dark:bg-base-950 dark:text-base-300"
      >
        Privacy: your resume PDF is processed in memory and is not saved. Resume
        text is sent only to the configured model provider when AI parsing is
        enabled. Extracted profile data is visible only to your signed-in
        account. Scanned image-only PDFs cannot be read; export a text-based PDF.
      </aside>

      <ResumeUpload aiEnabled={aiEnabled} />
    </div>
  );
}
