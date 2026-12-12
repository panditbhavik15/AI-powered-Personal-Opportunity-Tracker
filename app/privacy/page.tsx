// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { readFileSync } from "node:fs";
import { join } from "node:path";

export const dynamic = "force-dynamic";

export default function PrivacyPage() {
  const content = readFileSync(join(process.cwd(), "PRIVACY.md"), "utf8");

  return (
    <article className="mx-auto max-w-3xl space-y-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
        Privacy Policy
      </h1>
      <pre className="whitespace-pre-wrap break-words text-sm leading-6 text-base-800 dark:text-base-200">
        {content}
      </pre>
    </article>
  );
}
