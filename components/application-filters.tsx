"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  APPLICATION_STAGE_LABELS,
  APPLICATION_STAGES,
  type ApplicationStageValue,
} from "@/lib/applications";
import {
  CATEGORY_LABELS,
  CATEGORY_VALUES,
  type CategoryValue,
} from "@/lib/validators/opportunity";

export function ApplicationFilters({
  query,
  stage,
  category,
  sort,
}: {
  query: string;
  stage?: ApplicationStageValue;
  category?: CategoryValue;
  sort: "deadline" | "updated" | "stage";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(query);
  const [nextStage, setNextStage] = useState(stage ?? "");
  const [nextCategory, setNextCategory] = useState(category ?? "");
  const [nextSort, setNextSort] = useState(sort);

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (nextStage) params.set("stage", nextStage);
    if (nextCategory) params.set("category", nextCategory);
    if (nextSort && nextSort !== "deadline") params.set("sort", nextSort);
    const search = params.toString();
    router.push(search ? `${pathname}?${search}` : pathname);
  }

  const selectClass =
    "rounded-md border border-base-300 bg-white px-2.5 py-1.5 text-sm text-base-900 dark:border-base-700 dark:bg-base-950 dark:text-base-100";

  return (
    <form
      onSubmit={apply}
      aria-label="Filter applications"
      className="flex flex-wrap items-end gap-3 rounded-xl border border-base-200 bg-white p-3.5 dark:border-base-800 dark:bg-base-900"
    >
      <div className="min-w-[12rem] flex-1">
        <label
          htmlFor="application-search"
          className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
        >
          Search
        </label>
        <input
          id="application-search"
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Title, organization, notes"
          className="w-full rounded-md border border-base-300 bg-white px-3 py-1.5 text-sm text-base-900 placeholder:text-base-400 dark:border-base-700 dark:bg-base-950 dark:text-base-100"
        />
      </div>
      <div>
        <label
          htmlFor="application-filter-stage"
          className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
        >
          Stage
        </label>
        <select
          id="application-filter-stage"
          value={nextStage}
          onChange={(event) => setNextStage(event.target.value)}
          className={selectClass}
        >
          <option value="">All stages</option>
          {APPLICATION_STAGES.map((value) => (
            <option key={value} value={value}>
              {APPLICATION_STAGE_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor="application-filter-category"
          className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
        >
          Category
        </label>
        <select
          id="application-filter-category"
          value={nextCategory}
          onChange={(event) => setNextCategory(event.target.value)}
          className={selectClass}
        >
          <option value="">All categories</option>
          {CATEGORY_VALUES.map((value) => (
            <option key={value} value={value}>
              {CATEGORY_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor="application-filter-sort"
          className="mb-1 block text-xs font-medium text-base-700 dark:text-base-200"
        >
          Sort
        </label>
        <select
          id="application-filter-sort"
          value={nextSort}
          onChange={(event) => setNextSort(event.target.value as typeof nextSort)}
          className={selectClass}
        >
          <option value="deadline">Nearest deadline</option>
          <option value="updated">Recently updated</option>
          <option value="stage">Lifecycle stage</option>
        </select>
      </div>
      <button
        type="submit"
        className="rounded-md bg-accent-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-accent-700"
      >
        Apply filters
      </button>
      {(query || stage || category || sort !== "deadline") && (
        <Link
          href="/applications"
          className="pb-1.5 text-sm font-medium text-accent-600 underline dark:text-accent-400"
        >
          Clear filters
        </Link>
      )}
    </form>
  );
}
