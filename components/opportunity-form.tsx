"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import type {
  OpportunityFormState,
  OpportunityFormValues,
} from "@/lib/actions/opportunity";
import type {
  FieldReviewInfo,
  FieldReviewMap,
} from "@/lib/ai/import-review";
import {
  CATEGORY_LABELS,
  CATEGORY_VALUES,
  STATUS_LABELS,
  STATUS_VALUES,
} from "@/lib/validators/opportunity";

interface OpportunityFormProps {
  action: (
    prevState: OpportunityFormState,
    formData: FormData,
  ) => Promise<OpportunityFormState>;
  initialValues?: Partial<OpportunityFormValues>;
  submitLabel: string;
  cancelHref: string;
  /** Per-field extraction markers shown on the import review screen. */
  fieldReviews?: FieldReviewMap;
}

const INPUT_CLASS =
  "w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 placeholder:text-base-400 aria-[invalid=true]:border-red-600 dark:border-base-700 dark:bg-base-950 dark:text-base-100 dark:aria-[invalid=true]:border-red-500";

function FieldLabel({
  htmlFor,
  children,
  required = false,
}: {
  htmlFor: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
    >
      {children}
      {required && (
        <span aria-hidden="true" className="ml-1 text-red-600 dark:text-red-400">
          *
        </span>
      )}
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

const REVIEW_LABEL: Record<FieldReviewInfo["status"], string> = {
  extracted: "Extracted",
  empty: "No value found",
  "needs check": "Needs check",
};

const REVIEW_TONE: Record<FieldReviewInfo["status"], string> = {
  extracted:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200",
  empty:
    "border-base-200 bg-base-50 text-base-600 dark:border-base-700 dark:bg-base-900 dark:text-base-300",
  "needs check":
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200",
};

const CONFIDENCE_LABEL: Record<NonNullable<FieldReviewInfo["confidence"]>, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

const CONFIDENCE_TONE: Record<NonNullable<FieldReviewInfo["confidence"]>, string> = {
  high:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200",
  medium:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200",
  low:
    "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200",
};

function FieldReviewNote({ review }: { review?: FieldReviewInfo }) {
  if (!review) {
    return null;
  }
  return (
    <div className="mt-1.5 space-y-1 text-xs">
      <span className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${REVIEW_TONE[review.status]}`}
        >
          {REVIEW_LABEL[review.status]}
        </span>
        {review.confidence && (
          <span
            className={`inline-flex rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${CONFIDENCE_TONE[review.confidence]}`}
          >
            {`Confidence: ${CONFIDENCE_LABEL[review.confidence]}`}
          </span>
        )}
      </span>
      {review.evidence && (
        <p className="text-base-600 dark:text-base-300">
          Quote: <span className="italic">&ldquo;{review.evidence}&rdquo;</span>
        </p>
      )}
      {review.note && (
        <p className="text-amber-700 dark:text-amber-300">{review.note}</p>
      )}
    </div>
  );
}

export function OpportunityForm({
  action,
  initialValues,
  submitLabel,
  cancelHref,
  fieldReviews,
}: OpportunityFormProps) {
  const [state, formAction] = useActionState(action, {});
  const values: Partial<OpportunityFormValues> = state.values ?? initialValues ?? {};
  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form
      key={state.attempt ?? 0}
      action={formAction}
      className="space-y-6 rounded-xl border border-base-200 bg-white p-6 dark:border-base-800 dark:bg-base-900"
    >
      <p className="text-xs text-base-600 dark:text-base-300">
        Fields marked with <span className="font-semibold text-red-600 dark:text-red-400">*</span>{" "}
        are required.
      </p>

      {state.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          {state.error}
        </div>
      )}

      {/* Group 1: Basic Info */}
      <fieldset className="space-y-4 border-b border-base-200 pb-6 dark:border-base-800">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Basic Information
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="title" required>
              Title
            </FieldLabel>
            <input
              id="title"
              name="title"
              type="text"
              required
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? "title-error" : undefined}
              defaultValue={values.title ?? ""}
              placeholder="Software Engineering Intern"
              className={INPUT_CLASS}
            />
            <FieldError id="title-error" message={fieldErrors.title} />
            <FieldReviewNote review={fieldReviews?.title} />
          </div>

          <div>
            <FieldLabel htmlFor="organization" required>
              Organization
            </FieldLabel>
            <input
              id="organization"
              name="organization"
              type="text"
              required
              aria-invalid={Boolean(fieldErrors.organization)}
              aria-describedby={
                fieldErrors.organization ? "organization-error" : undefined
              }
              defaultValue={values.organization ?? ""}
              placeholder="Acme Corp"
              className={INPUT_CLASS}
            />
            <FieldError id="organization-error" message={fieldErrors.organization} />
            <FieldReviewNote review={fieldReviews?.organization} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="category" required>
              Category
            </FieldLabel>
            <select
              id="category"
              name="category"
              required
              aria-invalid={Boolean(fieldErrors.category)}
              aria-describedby={fieldErrors.category ? "category-error" : undefined}
              defaultValue={values.category ?? "INTERNSHIP"}
              className={INPUT_CLASS}
            >
              {CATEGORY_VALUES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <FieldError id="category-error" message={fieldErrors.category} />
            <FieldReviewNote review={fieldReviews?.category} />
          </div>

          <div>
            <FieldLabel htmlFor="status">Status</FieldLabel>
            <select
              id="status"
              name="status"
              aria-invalid={Boolean(fieldErrors.status)}
              aria-describedby={fieldErrors.status ? "status-error" : undefined}
              defaultValue={values.status ?? "DISCOVERED"}
              className={INPUT_CLASS}
            >
              {STATUS_VALUES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
            <FieldError id="status-error" message={fieldErrors.status} />
          </div>
        </div>
      </fieldset>

      {/* Group 2: Schedule & Location */}
      <fieldset className="space-y-4 border-b border-base-200 pb-6 dark:border-base-800">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Schedule & Location
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="deadline">Deadline</FieldLabel>
            <input
              id="deadline"
              name="deadline"
              type="datetime-local"
              aria-invalid={Boolean(fieldErrors.deadline)}
              aria-describedby={fieldErrors.deadline ? "deadline-error" : undefined}
              defaultValue={values.deadline ?? ""}
              className={INPUT_CLASS}
            />
            <FieldError id="deadline-error" message={fieldErrors.deadline} />
            <FieldReviewNote review={fieldReviews?.deadline} />
          </div>

          <div>
            <FieldLabel htmlFor="deadlineTimezone">Deadline Timezone</FieldLabel>
            <input
              id="deadlineTimezone"
              name="deadlineTimezone"
              type="text"
              aria-invalid={Boolean(fieldErrors.deadlineTimezone)}
              aria-describedby={
                fieldErrors.deadlineTimezone ? "deadlineTimezone-error" : undefined
              }
              defaultValue={values.deadlineTimezone ?? "Asia/Kolkata"}
              placeholder="Asia/Kolkata"
              className={INPUT_CLASS}
            />
            <FieldError
              id="deadlineTimezone-error"
              message={fieldErrors.deadlineTimezone}
            />
            <FieldReviewNote review={fieldReviews?.deadlineTimezone} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="location">Location</FieldLabel>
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
            <FieldReviewNote review={fieldReviews?.location} />
          </div>

          <div className="pb-2">
            <div className="flex items-end">
              <label
                htmlFor="isRemote"
                className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-base-800 dark:text-base-200"
              >
                <input
                  id="isRemote"
                  name="isRemote"
                  type="checkbox"
                  defaultChecked={values.isRemote ?? false}
                  className="h-4 w-4 rounded border-base-300 text-accent-600 dark:border-base-700"
                />
                Remote friendly
              </label>
            </div>
            <FieldReviewNote review={fieldReviews?.isRemote} />
          </div>
        </div>
      </fieldset>

      {/* Group 3: Compensation & Requirements */}
      <fieldset className="space-y-4 border-b border-base-200 pb-6 dark:border-base-800">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Compensation & Eligibility
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="stipendOrPrize">Stipend or Prize</FieldLabel>
            <input
              id="stipendOrPrize"
              name="stipendOrPrize"
              type="text"
              aria-invalid={Boolean(fieldErrors.stipendOrPrize)}
              aria-describedby={
                fieldErrors.stipendOrPrize ? "stipendOrPrize-error" : undefined
              }
              defaultValue={values.stipendOrPrize ?? ""}
              placeholder="₹50,000/month or $5,000 prize pool"
              className={INPUT_CLASS}
            />
            <FieldError id="stipendOrPrize-error" message={fieldErrors.stipendOrPrize} />
            <FieldReviewNote review={fieldReviews?.stipendOrPrize} />
          </div>

          <div>
            <FieldLabel htmlFor="eligibility">Eligibility</FieldLabel>
            <input
              id="eligibility"
              name="eligibility"
              type="text"
              aria-invalid={Boolean(fieldErrors.eligibility)}
              aria-describedby={fieldErrors.eligibility ? "eligibility-error" : undefined}
              defaultValue={values.eligibility ?? ""}
              placeholder="B.Tech / M.Tech students graduating in 2027"
              className={INPUT_CLASS}
            />
            <FieldError id="eligibility-error" message={fieldErrors.eligibility} />
            <FieldReviewNote review={fieldReviews?.eligibility} />
          </div>
        </div>

        <div>
                      <FieldLabel htmlFor="requiredDocuments">Required Documents</FieldLabel>
          <textarea
            id="requiredDocuments"
            name="requiredDocuments"
            rows={2}
            aria-invalid={Boolean(fieldErrors.requiredDocuments)}
            aria-describedby={
              fieldErrors.requiredDocuments ? "requiredDocuments-error" : undefined
            }
            defaultValue={values.requiredDocuments ?? ""}
            placeholder="Resume, Transcript, Cover Letter (comma or newline separated)"
            className={INPUT_CLASS}
          />
          <FieldError
            id="requiredDocuments-error"
            message={fieldErrors.requiredDocuments}
          />
          <FieldReviewNote review={fieldReviews?.requiredDocuments} />
        </div>

        <div>
          <FieldLabel htmlFor="requiredSkills">Required Skills (optional)</FieldLabel>
          <textarea
            id="requiredSkills"
            name="requiredSkills"
            rows={2}
            aria-invalid={Boolean(fieldErrors.requiredSkills)}
            aria-describedby={
              fieldErrors.requiredSkills ? "requiredSkills-error" : undefined
            }
            defaultValue={values.requiredSkills ?? ""}
            placeholder="React, TypeScript, SQL (comma or newline separated; leave blank to detect from the listing text)"
            className={INPUT_CLASS}
          />
          <FieldError
            id="requiredSkills-error"
            message={fieldErrors.requiredSkills}
          />
        </div>
      </fieldset>

      {/* Group 4: Source & Notes */}
      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-base-900 dark:text-base-100">
          Source & Notes
        </legend>

        <div>
          <FieldLabel htmlFor="sourceUrl">Source URL</FieldLabel>
          <input
            id="sourceUrl"
            name="sourceUrl"
            type="url"
            aria-invalid={Boolean(fieldErrors.sourceUrl)}
            aria-describedby={fieldErrors.sourceUrl ? "sourceUrl-error" : undefined}
            defaultValue={values.sourceUrl ?? ""}
            placeholder="https://example.com/opportunity"
            className={INPUT_CLASS}
          />
          <FieldError id="sourceUrl-error" message={fieldErrors.sourceUrl} />
        </div>

        <div>
          <FieldLabel htmlFor="notes">Notes</FieldLabel>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            aria-invalid={Boolean(fieldErrors.notes)}
            aria-describedby={fieldErrors.notes ? "notes-error" : undefined}
            defaultValue={values.notes ?? ""}
            placeholder="Referral contact, prep checklist, etc."
            className={INPUT_CLASS}
          />
          <FieldError id="notes-error" message={fieldErrors.notes} />
        </div>

        <div>
          <FieldLabel htmlFor="sourceText">Source Text (raw pasted post)</FieldLabel>
          <textarea
            id="sourceText"
            name="sourceText"
            rows={3}
            aria-invalid={Boolean(fieldErrors.sourceText)}
            aria-describedby={fieldErrors.sourceText ? "sourceText-error" : undefined}
            defaultValue={values.sourceText ?? ""}
            placeholder="Paste raw posting details for future reference"
            className={INPUT_CLASS}
          />
          <FieldError id="sourceText-error" message={fieldErrors.sourceText} />
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-base-200 pt-4 dark:border-base-800">
        <Link
          href={cancelHref}
          className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
        >
          Cancel
        </Link>
        <SubmitButton label={submitLabel} />
      </div>
    </form>
  );
}
