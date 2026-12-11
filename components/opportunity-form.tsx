"use client";

import Link from "next/link";
import { useActionState } from "react";
import type {
  OpportunityFormState,
  OpportunityFormValues,
} from "@/lib/actions/opportunity";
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
}

const INPUT_CLASS =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none";

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

export function OpportunityForm({
  action,
  initialValues,
  submitLabel,
  cancelHref,
}: OpportunityFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const values: Partial<OpportunityFormValues> = state.values ?? initialValues ?? {};
  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form
      key={state.attempt ?? 0}
      action={formAction}
      className="space-y-5 rounded-lg border border-neutral-200 bg-white p-6"
    >
      {state.error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="title" className="mb-1 block text-sm font-medium">
            Title *
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            defaultValue={values.title ?? ""}
            placeholder="Software Engineering Intern"
            className={INPUT_CLASS}
          />
          <FieldError message={fieldErrors.title} />
        </div>

        <div>
          <label htmlFor="organization" className="mb-1 block text-sm font-medium">
            Organization *
          </label>
          <input
            id="organization"
            name="organization"
            type="text"
            required
            defaultValue={values.organization ?? ""}
            placeholder="Acme Corp"
            className={INPUT_CLASS}
          />
          <FieldError message={fieldErrors.organization} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="mb-1 block text-sm font-medium">
            Category *
          </label>
          <select
            id="category"
            name="category"
            defaultValue={values.category ?? "INTERNSHIP"}
            className={INPUT_CLASS}
          >
            {CATEGORY_VALUES.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
          <FieldError message={fieldErrors.category} />
        </div>

        <div>
          <label htmlFor="status" className="mb-1 block text-sm font-medium">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={values.status ?? "DISCOVERED"}
            className={INPUT_CLASS}
          >
            {STATUS_VALUES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>
          <FieldError message={fieldErrors.status} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="deadline" className="mb-1 block text-sm font-medium">
            Deadline
          </label>
          <input
            id="deadline"
            name="deadline"
            type="datetime-local"
            defaultValue={values.deadline ?? ""}
            className={INPUT_CLASS}
          />
          <FieldError message={fieldErrors.deadline} />
        </div>

        <div>
          <label htmlFor="deadlineTimezone" className="mb-1 block text-sm font-medium">
            Deadline Timezone
          </label>
          <input
            id="deadlineTimezone"
            name="deadlineTimezone"
            type="text"
            defaultValue={values.deadlineTimezone ?? "Asia/Kolkata"}
            placeholder="Asia/Kolkata"
            className={INPUT_CLASS}
          />
          <FieldError message={fieldErrors.deadlineTimezone} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="location" className="mb-1 block text-sm font-medium">
            Location
          </label>
          <input
            id="location"
            name="location"
            type="text"
            defaultValue={values.location ?? ""}
            placeholder="Bengaluru, India"
            className={INPUT_CLASS}
          />
          <FieldError message={fieldErrors.location} />
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex items-center gap-2 text-sm font-medium">
            <input
              name="isRemote"
              type="checkbox"
              defaultChecked={values.isRemote ?? false}
              className="h-4 w-4 rounded border-neutral-300"
            />
            Remote friendly
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="stipendOrPrize" className="mb-1 block text-sm font-medium">
            Stipend or Prize
          </label>
          <input
            id="stipendOrPrize"
            name="stipendOrPrize"
            type="text"
            defaultValue={values.stipendOrPrize ?? ""}
            placeholder="₹50,000/month or $5,000 prize pool"
            className={INPUT_CLASS}
          />
          <FieldError message={fieldErrors.stipendOrPrize} />
        </div>

        <div>
          <label htmlFor="sourceUrl" className="mb-1 block text-sm font-medium">
            Source URL
          </label>
          <input
            id="sourceUrl"
            name="sourceUrl"
            type="url"
            defaultValue={values.sourceUrl ?? ""}
            placeholder="https://example.com/opportunity"
            className={INPUT_CLASS}
          />
          <FieldError message={fieldErrors.sourceUrl} />
        </div>
      </div>

      <div>
        <label htmlFor="eligibility" className="mb-1 block text-sm font-medium">
          Eligibility
        </label>
        <input
          id="eligibility"
          name="eligibility"
          type="text"
          defaultValue={values.eligibility ?? ""}
          placeholder="B.Tech / M.Tech students graduating in 2027"
          className={INPUT_CLASS}
        />
        <FieldError message={fieldErrors.eligibility} />
      </div>

      <div>
        <label htmlFor="requiredDocuments" className="mb-1 block text-sm font-medium">
          Required Documents
        </label>
        <textarea
          id="requiredDocuments"
          name="requiredDocuments"
          rows={2}
          defaultValue={values.requiredDocuments ?? ""}
          placeholder="Resume, Transcript, Cover Letter (comma or newline separated)"
          className={INPUT_CLASS}
        />
        <FieldError message={fieldErrors.requiredDocuments} />
      </div>

      <div>
        <label htmlFor="notes" className="mb-1 block text-sm font-medium">
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          defaultValue={values.notes ?? ""}
          placeholder="Referral contact, prep checklist, etc."
          className={INPUT_CLASS}
        />
        <FieldError message={fieldErrors.notes} />
      </div>

      <div>
        <label htmlFor="sourceText" className="mb-1 block text-sm font-medium">
          Source Text (raw pasted post)
        </label>
        <textarea
          id="sourceText"
          name="sourceText"
          rows={3}
          defaultValue={values.sourceText ?? ""}
          placeholder="Paste raw posting details for future reference"
          className={INPUT_CLASS}
        />
        <FieldError message={fieldErrors.sourceText} />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Link
          href={cancelHref}
          className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
        >
          {isPending ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
