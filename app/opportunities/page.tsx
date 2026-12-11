import Link from "next/link";
import { DeadlineBadge } from "@/components/opportunity-badges";
import { OpportunityFilters } from "@/components/opportunity-filters";
import { StatusSelect } from "@/components/status-select";
import { db } from "@/lib/db";
import { formatDeadlineInTimezone } from "@/lib/deadline";
import {
  CATEGORY_LABELS,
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

  const opportunities = await db.opportunity.findMany({
    where: {
      ...(activeCategory ? { category: activeCategory } : {}),
      ...(activeStatus ? { status: activeStatus } : {}),
    },
    orderBy: [
      { deadline: { sort: "asc", nulls: "last" } },
      { createdAt: "desc" },
    ],
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Opportunities</h1>
          <p className="text-sm text-neutral-600">
            Sorted by upcoming deadline (deadlines without a date appear last).
          </p>
        </div>
        <Link
          href="/opportunities/new"
          className="rounded-md bg-neutral-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          New Opportunity
        </Link>
      </div>

      <OpportunityFilters category={activeCategory} status={activeStatus} />

      {opportunities.length === 0 ? (
        <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center text-sm text-neutral-600">
          {activeCategory || activeStatus
            ? "No opportunities match the selected filters."
            : "No opportunities tracked yet. Add your first one!"}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Organization</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Deadline</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {opportunities.map((opp) => (
                <tr key={opp.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3 font-medium">
                    <Link
                      href={`/opportunities/${opp.id}`}
                      className="text-neutral-900 underline-offset-2 hover:underline"
                    >
                      {opp.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-neutral-700">{opp.organization}</td>
                  <td className="px-4 py-3 text-neutral-700">
                    {CATEGORY_LABELS[opp.category]}
                  </td>
                  <td className="px-4 py-3 text-neutral-700">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        {formatDeadlineInTimezone(opp.deadline, opp.deadlineTimezone)}
                      </span>
                      <DeadlineBadge deadline={opp.deadline} status={opp.status} showDays />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusSelect id={opp.id} currentStatus={opp.status} />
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
