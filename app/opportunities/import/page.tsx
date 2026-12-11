import Link from "next/link";

export default function ImportOpportunityPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Import Opportunity
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Paste a posting link or raw description to pre-fill the opportunity review form.
          </p>
        </div>
        <Link
          href="/opportunities"
          className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
        >
          Back to opportunities
        </Link>
      </div>

      <div
        role="note"
        className="rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900 dark:border-accent-800 dark:bg-accent-900/30 dark:text-accent-100"
      >
        AI extraction is not enabled yet in this build. Paste your link or posting text below
        to carry it directly into the manual review form.
      </div>

      <form
        method="GET"
        action="/opportunities/new"
        className="space-y-6 rounded-xl border border-base-200 bg-white p-6 dark:border-base-800 dark:bg-base-900"
      >
        <fieldset className="space-y-4">
          <legend className="text-base font-semibold text-base-900 dark:text-base-100">
            Source Details
          </legend>
          <p className="text-xs text-base-600 dark:text-base-300">
            Fields marked with <span className="font-semibold text-red-600 dark:text-red-400">*</span>{" "}
            are required in the final save step. Provide at least a URL or raw text below.
          </p>

          <div>
            <label
              htmlFor="import-sourceUrl"
              className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
            >
              Source URL
            </label>
            <input
              id="import-sourceUrl"
              name="sourceUrl"
              type="url"
              placeholder="https://example.com/careers/software-intern"
              className="w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 placeholder:text-base-400 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
            />
          </div>

          <div>
            <label
              htmlFor="import-sourceText"
              className="mb-1.5 block text-sm font-medium text-base-800 dark:text-base-200"
            >
              Raw Posting Text
            </label>
            <textarea
              id="import-sourceText"
              name="sourceText"
              rows={6}
              placeholder="Paste the job description, hackathon rules, deadline, or eligibility details..."
              className="w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm text-base-900 placeholder:text-base-400 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
            />
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-base-200 pt-4 dark:border-base-800">
          <Link
            href="/opportunities/new"
            className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
          >
            Skip to blank form
          </Link>
          <button
            type="submit"
            className="rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-500"
          >
            Continue to review form
          </button>
        </div>
      </form>
    </div>
  );
}
