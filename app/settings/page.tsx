// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { deleteAccountAction } from "@/lib/actions/auth";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
        Settings
      </h1>

      <section className="rounded-xl border border-red-200 bg-white p-5 dark:border-red-900 dark:bg-base-900">
        <h2 className="text-base font-semibold text-red-700 dark:text-red-400">
          Delete account
        </h2>
        <p className="mt-1 text-sm text-base-600 dark:text-base-300">
          This permanently deletes your account and all of your opportunities.
          This cannot be undone.
        </p>
        <form action={deleteAccountAction} className="mt-4">
          <button
            type="submit"
            className="rounded-md bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Delete my account
          </button>
        </form>
      </section>
    </div>
  );
}
