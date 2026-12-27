// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { DashboardInsights, type DashboardOpportunity } from "@/components/dashboard-insights";
import { DbSetupBanner } from "@/components/db-setup-banner";
import { DeadlineBadge, StatusBadge } from "@/components/opportunity-badges";
import { db } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { profileIntelligenceFromRecord, type IntelligenceProfile } from "@/lib/profile";
import type { ApplicationTaskRecord } from "@/lib/applications";
import {
  formatDeadlineInTimezone,
  getDaysRemaining,
  getDeadlineBadge,
} from "@/lib/deadline";
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  STATUS_VALUES,
  type OpportunityStatusValue,
} from "@/lib/validators/opportunity";

export const dynamic = "force-dynamic";

async function fetchDashboardData(now: Date, userId: string) {
  if (!process.env.DATABASE_URL) {
    return {
      isDbConfigured: false as const,
      statusGroups: [],
      upcomingDeadlines: [],
      totalCount: 0,
      allOpportunities: [] as DashboardOpportunity[],
      profile: null as IntelligenceProfile | null,
      tasks: [] as ApplicationTaskRecord[],
    };
  }

  try {
    const [statusGroups, upcomingDeadlines, totalCount] = await Promise.all([
      db.opportunity.groupBy({
        by: ["status"],
        _count: { _all: true },
        where: { userId },
      }),
      db.opportunity.findMany({
        where: { userId, deadline: { gte: now } },
        orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
        take: 25,
      }),
      db.opportunity.count({ where: { userId } }),
    ]);

    const profileDelegate = (db as unknown as {
      userProfile?: { findUnique: typeof db.userProfile.findUnique };
    }).userProfile;
    const taskDelegate = (db as unknown as {
      applicationTask?: { findMany: typeof db.applicationTask.findMany };
    }).applicationTask;

    const [allRecords, profileRecord, taskRecords] = await Promise.all([
      Promise.resolve(
        db.opportunity.findMany({
          where: { userId },
          orderBy: [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
        }),
      ).catch((error) => {
        console.error("DashboardPage opportunity list query failed:", error);
        return [];
      }),
      profileDelegate?.findUnique
        ? Promise.resolve(profileDelegate.findUnique({ where: { userId } })).catch((error) => {
            console.error("DashboardPage profile query failed:", error);
            return null;
          })
        : Promise.resolve(null),
      taskDelegate?.findMany
        ? Promise.resolve(
            taskDelegate.findMany({
              where: { userId },
              orderBy: [{ completed: "asc" }, { dueDate: "asc" }],
            }),
          ).catch((error) => {
            console.error("DashboardPage task query failed:", error);
            return [];
          })
        : Promise.resolve([]),
    ]);

    return {
      isDbConfigured: true as const,
      statusGroups,
      upcomingDeadlines,
      totalCount,
      allOpportunities: Array.isArray(allRecords)
        ? (allRecords as unknown as DashboardOpportunity[])
        : [],
      profile: profileIntelligenceFromRecord(profileRecord),
      tasks: Array.isArray(taskRecords) ? (taskRecords as unknown as ApplicationTaskRecord[]) : [],
    };
  } catch (error) {
    console.error("DashboardPage database query failed:", error);
    throw new Error("Unable to load dashboard data from the database.");
  }
}

export default async function DashboardPage() {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }
  const now = new Date();
  const {
    isDbConfigured,
    statusGroups,
    upcomingDeadlines,
    totalCount,
    allOpportunities,
    profile,
    tasks,
  } = await fetchDashboardData(now, session.userId);

  const countsByStatus = new Map<OpportunityStatusValue, number>();
  for (const status of STATUS_VALUES) {
    countsByStatus.set(status, 0);
  }
  for (const group of statusGroups) {
    countsByStatus.set(group.status, group._count._all);
  }

  const nextFiveDeadlines = upcomingDeadlines.slice(0, 5);
  const closingWithinSevenDays = upcomingDeadlines.filter(
    (opp) => getDeadlineBadge(opp.deadline, opp.status, now) === "CLOSING_SOON",
  );

  return (
    <div className="space-y-8">
      {!isDbConfigured && <DbSetupBanner />}
      <section className="flex flex-col gap-4 rounded-xl border border-base-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between dark:border-base-800 dark:bg-base-900">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Track {totalCount} {totalCount === 1 ? "opportunity" : "opportunities"} and
            your application pipeline in one place.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/opportunities/import"
            className="rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-500"
          >
            Import from link
          </Link>
          <Link
            href="/opportunities/new"
            className="rounded-md border border-base-300 bg-white px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800"
          >
            Add manually
          </Link>
          <Link
            href="/resume"
            className="rounded-md border border-base-300 bg-white px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:bg-base-900 dark:text-base-100 dark:hover:bg-base-800"
          >
            Import resume
          </Link>
        </div>
      </section>

      <section aria-labelledby="status-counts-heading" className="space-y-3">
        <h2
          id="status-counts-heading"
          className="text-lg font-semibold text-base-900 dark:text-base-100"
        >
          Counts by status
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {STATUS_VALUES.map((status) => {
            const count = countsByStatus.get(status) ?? 0;
            return (
              <Link
                key={status}
                href={`/opportunities?status=${status}`}
                className="rounded-xl border border-base-200 bg-white p-4 transition-colors hover:border-accent-500 dark:border-base-800 dark:bg-base-900 dark:hover:border-accent-500"
              >
                <p className="text-xs font-medium text-base-600 dark:text-base-300">
                  {STATUS_LABELS[status]}
                </p>
                <p className="mt-1 text-2xl font-semibold text-base-900 dark:text-base-100">
                  {count}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {totalCount === 0 ? (
        <section className="rounded-xl border border-dashed border-base-300 bg-white p-8 text-center dark:border-base-700 dark:bg-base-900">
          <h2 className="text-base font-semibold text-base-900 dark:text-base-100">
            No opportunities yet
          </h2>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            No opportunities yet. Import your first one from a link or add one manually.
          </p>
          <div className="mt-4 flex justify-center gap-3">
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
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section
            aria-labelledby="closing-soon-heading"
            className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="closing-soon-heading"
                className="text-lg font-semibold text-base-900 dark:text-base-100"
              >
                Closing within 7 days
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                {closingWithinSevenDays.length} urgent
              </span>
            </div>

            {closingWithinSevenDays.length === 0 ? (
              <p className="mt-4 text-sm text-base-600 dark:text-base-300">
                Nothing is closing within the next 7 days.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-base-100 dark:divide-base-800">
                {closingWithinSevenDays.map((opp) => {
                  const days = opp.deadline ? getDaysRemaining(opp.deadline, now) : null;
                  return (
                    <li key={opp.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/opportunities/${opp.id}`}
                            className="font-medium text-base-900 hover:text-accent-600 hover:underline dark:text-base-100 dark:hover:text-accent-400"
                          >
                            {opp.title}
                          </Link>
                          <p className="text-xs text-base-600 dark:text-base-300">
                            {opp.organization} · {CATEGORY_LABELS[opp.category]}
                          </p>
                        </div>
                        <DeadlineBadge
                          deadline={opp.deadline}
                          status={opp.status}
                          showDays
                        />
                      </div>
                      {opp.deadline && (
                        <p className="mt-1 text-xs text-base-600 dark:text-base-400">
                          {formatDeadlineInTimezone(opp.deadline, opp.deadlineTimezone)}
                          {days !== null && ` (${days === 0 ? "today" : `${days}d left`})`}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="next-deadlines-heading"
            className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="next-deadlines-heading"
                className="text-lg font-semibold text-base-900 dark:text-base-100"
              >
                Next 5 deadlines
              </h2>
              <Link
                href="/opportunities"
                className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-400"
              >
                View all
              </Link>
            </div>

            {nextFiveDeadlines.length === 0 ? (
              <p className="mt-4 text-sm text-base-600 dark:text-base-300">
                No upcoming deadlines scheduled.{" "}
                <Link
                  href="/opportunities/new"
                  className="text-accent-600 underline dark:text-accent-400"
                >
                  Add an opportunity with a deadline
                </Link>
                .
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-base-100 dark:divide-base-800">
                {nextFiveDeadlines.map((opp) => (
                  <li key={opp.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/opportunities/${opp.id}`}
                          className="font-medium text-base-900 hover:text-accent-600 hover:underline dark:text-base-100 dark:hover:text-accent-400"
                        >
                          {opp.title}
                        </Link>
                        <p className="text-xs text-base-600 dark:text-base-300">
                          {opp.organization} · {CATEGORY_LABELS[opp.category]}
                        </p>
                      </div>
                      <StatusBadge status={opp.status} />
                    </div>
                    <p className="mt-1 text-xs text-base-600 dark:text-base-400">
                      {formatDeadlineInTimezone(opp.deadline, opp.deadlineTimezone)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {totalCount > 0 && (
        <DashboardInsights
          opportunities={allOpportunities}
          profile={profile}
          tasks={tasks}
          now={now}
        />
      )}
    </div>
  );
}
