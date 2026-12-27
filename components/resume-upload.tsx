"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useActionState } from "react";
import { ProfileForm } from "@/components/profile-form";
import { SubmitButton } from "@/components/submit-button";
import { uploadResumeAction } from "@/lib/actions/resume";
import { saveResumeProfileAction } from "@/lib/actions/profile";

export function ResumeUpload({ aiEnabled }: { aiEnabled: boolean }) {
  const [state, formAction, pending] = useActionState(uploadResumeAction, {});

  return (
    <div className="space-y-6">
      <form
        action={formAction}
        className="space-y-4 rounded-xl border border-base-200 bg-white p-6 dark:border-base-800 dark:bg-base-900"
      >
        <div>
          <h2 className="text-base font-semibold text-base-900 dark:text-base-100">
            Upload resume PDF
          </h2>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            The PDF is read in memory, validated, and never stored or served
            publicly. Only the extracted profile is saved, and only after you
            review and submit the form below.
          </p>
        </div>

        {!aiEnabled && (
          <p
            role="note"
            className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-100"
          >
            AI resume parsing is not enabled on this server. You can still fill
            out your profile on the{" "}
            <a href="/profile" className="font-medium underline">
              Profile page
            </a>
            .
          </p>
        )}

        {state.error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
          >
            {state.error}
          </div>
        )}

        <div>
          <label
            htmlFor="resume-file"
            className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
          >
            Resume file (PDF, up to 5 MB)
          </label>
          <input
            id="resume-file"
            name="resume"
            type="file"
            accept="application/pdf,.pdf"
            required
            disabled={!aiEnabled || pending}
            className="block w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 file:mr-3 file:rounded file:border-0 file:bg-base-100 file:px-2.5 file:py-1 file:text-sm file:font-medium disabled:opacity-60 dark:border-base-700 dark:bg-base-950 dark:text-base-100 dark:file:bg-base-800"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!aiEnabled || pending}
            className="rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Reading resume..." : "Extract profile from resume"}
          </button>
        </div>
      </form>

      {state.values && state.summary && (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100"
          >
            <p className="font-medium">
              Review the profile generated from {state.fileName ?? "your resume"}.
            </p>
            <p className="mt-1 text-xs">
              {state.summary.pageCount} page{state.summary.pageCount === 1 ? "" : "s"} ·{" "}
              {state.summary.counts.skills} skills, {state.summary.counts.education} education,{" "}
              {state.summary.counts.experience} experience, {state.summary.counts.projects} projects,{" "}
              {state.summary.counts.certifications} certifications extracted. Model:{" "}
              {state.summary.modelName}.
              {state.summary.truncated ? " The resume text was long and was capped before parsing." : ""}{" "}
              Edit anything that is wrong before you save.
            </p>
          </div>
          <ProfileForm
            action={saveResumeProfileAction}
            initialValues={state.values}
            resumeFileName={state.fileName}
            cancelHref="/profile"
            cancelLabel="Back to profile"
          />
        </div>
      )}
    </div>
  );
}
