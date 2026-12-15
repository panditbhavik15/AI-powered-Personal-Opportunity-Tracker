"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { useState } from "react";
import { LocalizedDate } from "@/components/localized-date";
import {
  DeadlineBadge,
  FitScoreBadge,
  StatusBadge,
} from "@/components/opportunity-badges";
import { StatusSelect } from "@/components/status-select";
import {
  CATEGORY_LABELS,
  type CategoryValue,
  type OpportunityStatusValue,
} from "@/lib/validators/opportunity";

export interface OpportunityListItem {
  id: string;
  title: string;
  organization: string;
  category: CategoryValue;
  status: OpportunityStatusValue;
  deadlineIso: string | null;
  deadlineFallback: string;
  deadlineTimezone: string;
  location: string | null;
  isRemote: boolean;
  /** Fit score from the user's profile, or null when the profile is empty. */
  fitScore?: number | null;
}

export function OpportunitiesView({ items }: { items: OpportunityListItem[] }) {
  const [desktopView, setDesktopView] = useState<"cards" | "table">("table");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-base-600 dark:text-base-300" aria-live="polite">
          Showing <span className="font-semibold text-base-900 dark:text-base-100">{items.length}</span>{" "}
          {items.length === 1 ? "opportunity" : "opportunities"}
        </p>

        <div
          role="group"
          aria-label="Desktop layout view"
          className="hidden items-center gap-1 rounded-lg border border-base-300 bg-white p-1 md:inline-flex dark:border-base-700 dark:bg-base-900"
        >
          <button
            type="button"
            aria-pressed={desktopView === "table"}
            onClick={() => setDesktopView("table")}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              desktopView === "table"
                ? "bg-accent-600 text-white"
                : "text-base-700 hover:bg-base-100 dark:text-base-200 dark:hover:bg-base-800"
            }`}
          >
            Table view
          </button>
          <button
            type="button"
            aria-pressed={desktopView === "cards"}
            onClick={() => setDesktopView("cards")}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              desktopView === "cards"
                ? "bg-accent-600 text-white"
                : "text-base-700 hover:bg-base-100 dark:text-base-200 dark:hover:bg-base-800"
            }`}
          >
            Card view
          </button>
        </div>
      </div>

      {/* Cards: always shown on mobile, and on desktop when Card view is selected */}
      <div
        className={
          desktopView === "cards"
            ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            : "grid gap-4 md:hidden"
        }
      >
        {items.map((opp) => (
          <article
            key={opp.id}
            className="flex flex-col justify-between gap-4 rounded-xl border border-base-200 bg-white p-4 shadow-xs dark:border-base-800 dark:bg-base-900"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-base-600 dark:text-base-300">
                  {CATEGORY_LABELS[opp.category]}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {opp.fitScore != null && <FitScoreBadge score={opp.fitScore} />}
                  <StatusBadge status={opp.status} />
                  <DeadlineBadge deadline={opp.deadlineIso} status={opp.status} showDays />
                </div>
              </div>

              <h2 className="text-base font-semibold text-base-900 dark:text-base-100">
                <Link
                  href={`/opportunities/${opp.id}`}
                  className="hover:text-accent-600 hover:underline dark:hover:text-accent-400"
                >
                  {opp.title}
                </Link>
              </h2>

              <p className="text-sm text-base-700 dark:text-base-300">{opp.organization}</p>

              {(opp.location || opp.isRemote) && (
                <p className="text-xs text-base-600 dark:text-base-400">
                  {[opp.location, opp.isRemote ? "Remote" : null].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-base-100 pt-3 dark:border-base-800">
              <div className="text-xs text-base-600 dark:text-base-300">
                <span className="font-medium text-base-800 dark:text-base-200">Deadline: </span>
                {opp.deadlineIso ? (
                  <>
                    <LocalizedDate
                      dateIso={opp.deadlineIso}
                      timeZone={opp.deadlineTimezone}
                      fallback={opp.deadlineFallback}
                    />{" "}
                    <span className="text-base-500 dark:text-base-400">
                      ({opp.deadlineTimezone})
                    </span>
                  </>
                ) : (
                  <span>No deadline</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <StatusSelect id={opp.id} currentStatus={opp.status} />
                <Link
                  href={`/opportunities/${opp.id}`}
                  className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-400"
                >
                  Details →
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Compact Table: desktop only when Table view is selected */}
      {desktopView === "table" && (
        <div className="hidden overflow-x-auto rounded-xl border border-base-200 bg-white md:block dark:border-base-800 dark:bg-base-900">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-base-200 bg-base-50 text-xs uppercase text-base-600 dark:border-base-800 dark:bg-base-950 dark:text-base-300">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Title
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Organization
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Category
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Deadline
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-200 dark:divide-base-800">
              {items.map((opp) => (
                <tr
                  key={opp.id}
                  className="hover:bg-base-50 dark:hover:bg-base-800/50"
                >
                  <td className="px-4 py-3 font-medium">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/opportunities/${opp.id}`}
                        className="text-base-900 hover:text-accent-600 hover:underline dark:text-base-100 dark:hover:text-accent-400"
                      >
                        {opp.title}
                      </Link>
                      {opp.fitScore != null && (
                        <FitScoreBadge score={opp.fitScore} />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-base-700 dark:text-base-300">
                    {opp.organization}
                  </td>
                  <td className="px-4 py-3 text-base-700 dark:text-base-300">
                    {CATEGORY_LABELS[opp.category]}
                  </td>
                  <td className="px-4 py-3 text-base-700 dark:text-base-300">
                    <div className="flex flex-wrap items-center gap-2">
                      {opp.deadlineIso ? (
                        <span>
                          <LocalizedDate
                            dateIso={opp.deadlineIso}
                            timeZone={opp.deadlineTimezone}
                            fallback={opp.deadlineFallback}
                          />{" "}
                          <span className="text-xs text-base-500 dark:text-base-400">
                            ({opp.deadlineTimezone})
                          </span>
                        </span>
                      ) : (
                        <span>No deadline</span>
                      )}
                      <DeadlineBadge deadline={opp.deadlineIso} status={opp.status} showDays />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <StatusSelect id={opp.id} currentStatus={opp.status} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
