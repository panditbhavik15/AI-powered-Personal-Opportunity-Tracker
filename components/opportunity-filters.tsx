"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CATEGORY_LABELS,
  CATEGORY_VALUES,
  STATUS_LABELS,
  STATUS_VALUES,
  type CategoryValue,
  type OpportunityStatusValue,
} from "@/lib/validators/opportunity";

export function OpportunityFilters({
  category,
  status,
}: {
  category?: CategoryValue;
  status?: OpportunityStatusValue;
}) {
  const router = useRouter();
  const pathname = usePathname();

  function updateParam(key: "category" | "status", value: string) {
    const params = new URLSearchParams();
    const nextCategory = key === "category" ? value : category ?? "";
    const nextStatus = key === "status" ? value : status ?? "";

    if (nextCategory) {
      params.set("category", nextCategory);
    }
    if (nextStatus) {
      params.set("status", nextStatus);
    }

    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-base-200 bg-white p-3.5 dark:border-base-800 dark:bg-base-900">
      <div className="flex items-center gap-2 text-sm">
        <label
          htmlFor="filter-category"
          className="font-medium text-base-700 dark:text-base-200"
        >
          Category
        </label>
        <select
          id="filter-category"
          value={category ?? ""}
          onChange={(e) => updateParam("category", e.target.value)}
          className="rounded-md border border-base-300 bg-white px-2.5 py-1.5 text-sm text-base-900 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
        >
          <option value="">All categories</option>
          {CATEGORY_VALUES.map((val) => (
            <option key={val} value={val}>
              {CATEGORY_LABELS[val]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <label
          htmlFor="filter-status"
          className="font-medium text-base-700 dark:text-base-200"
        >
          Status
        </label>
        <select
          id="filter-status"
          value={status ?? ""}
          onChange={(e) => updateParam("status", e.target.value)}
          className="rounded-md border border-base-300 bg-white px-2.5 py-1.5 text-sm text-base-900 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
        >
          <option value="">All statuses</option>
          {STATUS_VALUES.map((val) => (
            <option key={val} value={val}>
              {STATUS_LABELS[val]}
            </option>
          ))}
        </select>
      </div>

      {(category || status) && (
        <Link
          href="/opportunities"
          className="text-sm font-medium text-accent-600 underline hover:text-accent-700 dark:text-accent-400 dark:hover:text-accent-300"
        >
          Clear filters
        </Link>
      )}
    </div>
  );
}
