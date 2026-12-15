// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { DbSetupBanner } from "@/components/db-setup-banner";
import {
  OpportunitiesView,
  type OpportunityListItem,
} from "@/components/opportunities-view";
import { OpportunityFilters } from "@/components/opportunity-filters";
import { db } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { formatDeadlineInTimezone } from "@/lib/deadline";
import { computeFitScore, profileFromRecord } from "@/lib/fit-score";
import {
  opportunityFilterSchema,
  type CategoryValue,
  type OpportunityStatusValue,
} from "@/lib/validators/opportunity";

export const dynamic = "force-dynamic";

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawCategory = typeof params.category === "string" ? params.category : undefined;
  const rawStatus = typeof params.status === "string" ? params.status : undefined;

  const parsedFilters = opportunityFilterSchema.safeParse({
    category: rawCategory || undefined,
    status: rawStatus || undefined,
  });

  const activeCategory: CategoryValue | undefined = parsedFilters.success
    ? parsedFilters.data.category
    : undefined;
  const activeStatus: OpportunityStatusValue | undefined = parsedFilters.success
    ? parsedFilters.data.status
    : undefined;

  const session = await readSession();
  if (!session) {
    redirect("/login");
  }

  const isDbConfigured = Boolean(process.env.DATABASE_URL);
  const opportunities = isDbConfigured
    ? await db.opportunity.findMany({
        where: {
          userId: session.userId,
          ...(activeCategory ? { category: activeCategory } : {}),
          ...(activeStatus ? { status: activeStatus } : {}),
        },
        orderBy: [
          { deadline: { sort: "asc", nulls: "last" } },
          { createdAt: "desc" },
        ],
      })
    : [];

  const profile = isDbConfigured
    ? await db.userProfile.findUnique({ where: { userId: session.userId } })
    : null;
  const fitProfile = profile ? profileFromRecord(profile) : null;

  const listItems: OpportunityListItem[] = opportunities.map((opp) => ({
    id: opp.id,
    title: opp.title,
    organization: opp.organization,
    category: opp.category,
    status: opp.status,
    deadlineIso: opp.deadline ? opp.deadline.toISOString() : null,
    deadlineFallback: formatDeadlineInTimezone(opp.deadline, opp.deadlineTimezone),
    deadlineTimezone: opp.deadlineTimezone,
    location: opp.location,
    isRemote: opp.isRemote,
    fitScore: computeFitScore(fitProfile, opp)?.score ?? null,
  }));

  return (
    <div className="space-y-5">
      {!isDbConfigured && <DbSetupBanner />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Opportunities
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Sorted by upcoming deadline (items without a deadline appear last).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/opportunities/import"
            className="rounded-md border border-base-300 bg-white px-3.5 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800"
          >
            Import from link
          </Link>
          <Link
            href="/opportunities/new"
            className="rounded-md bg-accent-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-500"
          >
            New Opportunity
          </Link>
        </div>
      </div>

      <OpportunityFilters category={activeCategory} status={activeStatus} />

      {listItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-base-300 bg-white p-8 text-center dark:border-base-700 dark:bg-base-900">
          <p className="text-sm font-medium text-base-900 dark:text-base-100">
            {activeCategory || activeStatus
              ? "No opportunities match the selected filters."
              : "No opportunities yet. Import your first one from a link."}
          </p>
          <div className="mt-4 flex justify-center gap-3">
            {activeCategory || activeStatus ? (
              <Link
                href="/opportunities"
                className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
              >
                Clear filters
              </Link>
            ) : (
              <>
                <Link
                  href="/opportunities/import"
                  className="rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700"
                >
                  Import from link
                </Link>
                <Link
                  href="/opportunities/new"
                  className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
                >
                  Add manually
                </Link>
              </>
            )}
          </div>
        </div>
      ) : (
        <OpportunitiesView items={listItems} />
      )}
    </div>
  );
}
