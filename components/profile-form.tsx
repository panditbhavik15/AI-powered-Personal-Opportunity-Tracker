"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import type {
  ProfileFormState,
  ProfileFormValues,
} from "@/lib/actions/profile";
import {
  REMOTE_PREFERENCE_LABELS,
  REMOTE_PREFERENCE_VALUES,
} from "@/lib/validators/profile";
import {
  CATEGORY_LABELS,
  CATEGORY_VALUES,
} from "@/lib/validators/opportunity";
import { SECTION_PLACEHOLDERS } from "@/lib/resume/sections";

interface ProfileFormProps {
  action: (
    prevState: ProfileFormState,
    formData: FormData,
  ) => Promise<ProfileFormState>;
  initialValues?: Partial<ProfileFormValues>;
  /** Set after a resume upload so saving records the parsed file metadata. */
  resumeFileName?: string;
  cancelHref?: string;
  cancelLabel?: string;
}

const INPUT_CLASS =
  "w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 placeholder:text-base-400 aria-[invalid=true]:border-red-600 dark:border-base-700 dark:bg-base-950 dark:text-base-100 dark:aria-[invalid=true]:border-red-500";

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
    >
      {children}
    </label>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
      {message}
    </p>
  );
}

export function ProfileForm({
  action,
  initialValues,
  resumeFileName,
  cancelHref = "/opportunities",
  cancelLabel = "Back to opportunities",
}: ProfileFormProps) {
  const [state, formAction] = useActionState(action, {});
  const values: Partial<ProfileFormValues> = state.values ?? initialValues ?? {};
  const fieldErrors = state.fieldErrors ?? {};
  const selectedCategories = values.preferredCategories ?? [];

  return (
    <form
      key={state.attempt ?? 0}
      action={formAction}
      className="space-y-6 rounded-xl border border-base-200 bg-white p-6 dark:border-base-800 dark:bg-base-900"
    >
      {resumeFileName && (
        <input type="hidden" name="resumeFileName" value={resumeFileName} />
      )}

      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          {state.error}
        </div>
      )}

      {state.success && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          {state.success}
        </div>
      )}

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Academic profile
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="degree">Degree</FieldLabel>
            <input
              id="degree"
              name="degree"
              type="text"
              aria-invalid={Boolean(fieldErrors.degree)}
              aria-describedby={fieldErrors.degree ? "degree-error" : undefined}
              defaultValue={values.degree ?? ""}
              placeholder="B.Tech Computer Science"
              className={INPUT_CLASS}
            />
            <FieldError id="degree-error" message={fieldErrors.degree} />
          </div>
          <div>
            <FieldLabel htmlFor="college">College</FieldLabel>
            <input
              id="college"
              name="college"
              type="text"
              aria-invalid={Boolean(fieldErrors.college)}
              aria-describedby={fieldErrors.college ? "college-error" : undefined}
              defaultValue={values.college ?? ""}
              placeholder="Example Institute of Technology"
              className={INPUT_CLASS}
            />
            <FieldError id="college-error" message={fieldErrors.college} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="graduationYear">Graduation year</FieldLabel>
            <input
              id="graduationYear"
              name="graduationYear"
              type="number"
              inputMode="numeric"
              min={1950}
              max={2100}
              aria-invalid={Boolean(fieldErrors.graduationYear)}
              aria-describedby={
                fieldErrors.graduationYear ? "graduationYear-error" : undefined
              }
              defaultValue={values.graduationYear ?? ""}
              placeholder="2027"
              className={INPUT_CLASS}
            />
            <FieldError
              id="graduationYear-error"
              message={fieldErrors.graduationYear}
            />
          </div>
          <div>
            <FieldLabel htmlFor="cgpa">CGPA (optional, 10-point scale)</FieldLabel>
            <input
              id="cgpa"
              name="cgpa"
              type="number"
              inputMode="decimal"
              step="0.01"
              min={0}
              max={10}
              aria-invalid={Boolean(fieldErrors.cgpa)}
              aria-describedby={fieldErrors.cgpa ? "cgpa-error" : undefined}
              defaultValue={values.cgpa ?? ""}
              placeholder="8.5"
              className={INPUT_CLASS}
            />
            <FieldError id="cgpa-error" message={fieldErrors.cgpa} />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-base-200 pt-6 dark:border-base-800">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Skills, interests, and goals
        </legend>
        <div>
          <FieldLabel htmlFor="skills">Skills</FieldLabel>
          <textarea
            id="skills"
            name="skills"
            rows={3}
            aria-invalid={Boolean(fieldErrors.skills)}
            aria-describedby={fieldErrors.skills ? "skills-error" : undefined}
            defaultValue={values.skills ?? ""}
            placeholder="React, TypeScript, Python, SQL (comma or newline separated)"
            className={INPUT_CLASS}
          />
          <FieldError id="skills-error" message={fieldErrors.skills} />
        </div>

        <div>
          <FieldLabel htmlFor="interests">Interests</FieldLabel>
          <textarea
            id="interests"
            name="interests"
            rows={3}
            aria-invalid={Boolean(fieldErrors.interests)}
            aria-describedby={fieldErrors.interests ? "interests-error" : undefined}
            defaultValue={values.interests ?? ""}
            placeholder="AI, Hackathons, Open Source, Design (comma or newline separated)"
            className={INPUT_CLASS}
          />
          <FieldError id="interests-error" message={fieldErrors.interests} />
        </div>

        <div>
          <FieldLabel htmlFor="careerGoals">Career goals</FieldLabel>
          <textarea
            id="careerGoals"
            name="careerGoals"
            rows={3}
            aria-invalid={Boolean(fieldErrors.careerGoals)}
            aria-describedby={fieldErrors.careerGoals ? "careerGoals-error" : undefined}
            defaultValue={values.careerGoals ?? ""}
            placeholder="Become a machine learning engineer working on applied AI products."
            className={INPUT_CLASS}
          />
          <FieldError id="careerGoals-error" message={fieldErrors.careerGoals} />
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-base-200 pt-6 dark:border-base-800">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Location and preferences
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="location">Preferred location</FieldLabel>
            <input
              id="location"
              name="location"
              type="text"
              aria-invalid={Boolean(fieldErrors.location)}
              aria-describedby={fieldErrors.location ? "location-error" : undefined}
              defaultValue={values.location ?? ""}
              placeholder="Bengaluru, India"
              className={INPUT_CLASS}
            />
            <FieldError id="location-error" message={fieldErrors.location} />
          </div>
          <div>
            <FieldLabel htmlFor="remotePreference">Remote preference</FieldLabel>
            <select
              id="remotePreference"
              name="remotePreference"
              aria-invalid={Boolean(fieldErrors.remotePreference)}
              aria-describedby={
                fieldErrors.remotePreference ? "remotePreference-error" : undefined
              }
              defaultValue={values.remotePreference ?? "ANY"}
              className={INPUT_CLASS}
            >
              {REMOTE_PREFERENCE_VALUES.map((value) => (
                <option key={value} value={value}>
                  {REMOTE_PREFERENCE_LABELS[value]}
                </option>
              ))}
            </select>
            <FieldError
              id="remotePreference-error"
              message={fieldErrors.remotePreference}
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200">
            Opportunity categories
          </span>
          <div className="flex flex-wrap gap-4">
            {CATEGORY_VALUES.map((category) => (
              <label
                key={category}
                htmlFor={`preferredCategory-${category}`}
                className="inline-flex items-center gap-2 text-sm text-base-800 dark:text-base-200"
              >
                <input
                  id={`preferredCategory-${category}`}
                  name="preferredCategories"
                  type="checkbox"
                  value={category}
                  defaultChecked={selectedCategories.includes(category)}
                  className="h-4 w-4 rounded border-base-300 text-accent-600 dark:border-base-700"
                />
                {CATEGORY_LABELS[category]}
              </label>
            ))}
          </div>
          <FieldError
            id="preferredCategories-error"
            message={fieldErrors.preferredCategories}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-base-200 pt-6 dark:border-base-800">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Resume and portfolio links
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="resumeUrl">Resume link</FieldLabel>
            <input
              id="resumeUrl"
              name="resumeUrl"
              type="url"
              aria-invalid={Boolean(fieldErrors.resumeUrl)}
              aria-describedby={fieldErrors.resumeUrl ? "resumeUrl-error" : undefined}
              defaultValue={values.resumeUrl ?? ""}
              placeholder="https://drive.google.com/..."
              className={INPUT_CLASS}
            />
            <FieldError id="resumeUrl-error" message={fieldErrors.resumeUrl} />
          </div>
          <div>
            <FieldLabel htmlFor="portfolioUrl">Portfolio link</FieldLabel>
            <input
              id="portfolioUrl"
              name="portfolioUrl"
              type="url"
              aria-invalid={Boolean(fieldErrors.portfolioUrl)}
              aria-describedby={
                fieldErrors.portfolioUrl ? "portfolioUrl-error" : undefined
              }
              defaultValue={values.portfolioUrl ?? ""}
              placeholder="https://your-portfolio.example"
              className={INPUT_CLASS}
            />
            <FieldError id="portfolioUrl-error" message={fieldErrors.portfolioUrl} />
          </div>
        </div>
      </fieldset>

      <details
        className="border-t border-base-200 pt-6 dark:border-base-800"
        open={Boolean(
          values.education ||
            values.experience ||
            values.projects ||
            values.certifications,
        )}
      >
        <summary className="cursor-pointer text-base font-semibold text-base-900 dark:text-base-100">
          Resume details (education, experience, projects, certifications)
        </summary>
        <p className="mt-1 text-xs text-base-600 dark:text-base-300">
          One item per line. Separate columns with a pipe (|). These values are
          private to your account and are never shown on a public page.
        </p>
        <div className="mt-4 space-y-4">
          <div>
            <FieldLabel htmlFor="education">Education</FieldLabel>
            <textarea
              id="education"
              name="education"
              rows={3}
              aria-invalid={Boolean(fieldErrors.education)}
              aria-describedby={fieldErrors.education ? "education-error" : undefined}
              defaultValue={values.education ?? ""}
              placeholder={SECTION_PLACEHOLDERS.education}
              className={INPUT_CLASS}
            />
            <FieldError id="education-error" message={fieldErrors.education} />
          </div>
          <div>
            <FieldLabel htmlFor="experience">Experience</FieldLabel>
            <textarea
              id="experience"
              name="experience"
              rows={3}
              aria-invalid={Boolean(fieldErrors.experience)}
              aria-describedby={fieldErrors.experience ? "experience-error" : undefined}
              defaultValue={values.experience ?? ""}
              placeholder={SECTION_PLACEHOLDERS.experience}
              className={INPUT_CLASS}
            />
            <FieldError id="experience-error" message={fieldErrors.experience} />
          </div>
          <div>
            <FieldLabel htmlFor="projects">Projects</FieldLabel>
            <textarea
              id="projects"
              name="projects"
              rows={3}
              aria-invalid={Boolean(fieldErrors.projects)}
              aria-describedby={fieldErrors.projects ? "projects-error" : undefined}
              defaultValue={values.projects ?? ""}
              placeholder={SECTION_PLACEHOLDERS.projects}
              className={INPUT_CLASS}
            />
            <FieldError id="projects-error" message={fieldErrors.projects} />
          </div>
          <div>
            <FieldLabel htmlFor="certifications">Certifications</FieldLabel>
            <textarea
              id="certifications"
              name="certifications"
              rows={3}
              aria-invalid={Boolean(fieldErrors.certifications)}
              aria-describedby={
                fieldErrors.certifications ? "certifications-error" : undefined
              }
              defaultValue={values.certifications ?? ""}
              placeholder={SECTION_PLACEHOLDERS.certifications}
              className={INPUT_CLASS}
            />
            <FieldError
              id="certifications-error"
              message={fieldErrors.certifications}
            />
          </div>
        </div>
      </details>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-base-200 pt-4 dark:border-base-800">
        <Link
          href={cancelHref}
          className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
        >
          {cancelLabel}
        </Link>
        <SubmitButton label="Save profile" />
      </div>
    </form>
  );
}
