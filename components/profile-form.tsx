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

interface ProfileFormProps {
  action: (
    prevState: ProfileFormState,
    formData: FormData,
  ) => Promise<ProfileFormState>;
  initialValues?: Partial<ProfileFormValues>;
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

export function ProfileForm({ action, initialValues }: ProfileFormProps) {
  const [state, formAction] = useActionState(action, {});
  const values: Partial<ProfileFormValues> = state.values ?? initialValues ?? {};
  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form
      key={state.attempt ?? 0}
      action={formAction}
      className="space-y-6 rounded-xl border border-base-200 bg-white p-6 dark:border-base-800 dark:bg-base-900"
    >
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

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-base-200 pt-4 dark:border-base-800">
        <Link
          href="/opportunities"
          className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
        >
          Back to opportunities
        </Link>
        <SubmitButton label="Save profile" />
      </div>
    </form>
  );
}
