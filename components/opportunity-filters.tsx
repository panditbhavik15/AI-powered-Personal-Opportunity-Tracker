"use client";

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
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3">
      <label className="flex items-center gap-2 text-sm">
        <span className="text-neutral-600">Category</span>
        <select
          aria-label="Filter by category"
          value={category ?? ""}
          onChange={(e) => updateParam("category", e.target.value)}
          className="rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-sm"
        >
          <option value="">All</option>
          {CATEGORY_VALUES.map((val) => (
            <option key={val} value={val}>
              {CATEGORY_LABELS[val]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 text-sm">
        <span className="text-neutral-600">Status</span>
        <select
          aria-label="Filter by status"
          value={status ?? ""}
          onChange={(e) => updateParam("status", e.target.value)}
          className="rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-sm"
        >
          <option value="">All</option>
          {STATUS_VALUES.map((val) => (
            <option key={val} value={val}>
              {STATUS_LABELS[val]}
            </option>
          ))}
        </select>
      </label>

      {(category || status) && (
        <Link
          href="/opportunities"
          className="text-sm text-neutral-600 underline hover:text-neutral-900"
        >
          Clear filters
        </Link>
      )}
    </div>
  );
}
