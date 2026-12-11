// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

export function DbSetupBanner() {
  return (
    <aside
      role="status"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100"
    >
      <p className="font-semibold">Database not connected yet</p>
      <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
        Create <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900">.env</code>{" "}
        from <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900">.env.example</code>{" "}
        with your Supabase Postgres{" "}
        <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900">DATABASE_URL</code>,
        then run{" "}
        <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900">
          npx prisma migrate dev --name init
        </code>{" "}
        and restart the dev server to persist opportunities.
      </p>
    </aside>
  );
}
