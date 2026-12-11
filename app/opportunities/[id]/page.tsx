import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteOpportunityButton } from "@/components/delete-opportunity-button";
import { DeadlineBadge, StatusBadge } from "@/components/opportunity-badges";
import { StatusSelect } from "@/components/status-select";
import { db } from "@/lib/db";
import { formatDeadlineInTimezone, getDaysRemaining } from "@/lib/deadline";
import { CATEGORY_LABELS } from "@/lib/validators/opportunity";

export const dynamic = "force-dynamic";

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="grid gap-1 border-b border-neutral-100 py-3 sm:grid-cols-3 sm:gap-4 last:border-b-0">
      <dt className="text-sm font-medium text-neutral-500">{label}</dt>
      <dd className="text-sm text-neutral-900 sm:col-span-2">{value}</dd>
    </div>
  );
}

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const opportunity = await db.opportunity.findUnique({
    where: { id },
  });

  if (!opportunity) {
    notFound();
  }

  const daysRemaining = opportunity.deadline
    ? getDaysRemaining(opportunity.deadline)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/opportunities"
            className="text-sm text-neutral-600 hover:underline"
          >
            ← Back to opportunities
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{opportunity.title}</h1>
          <p className="text-sm text-neutral-600">
            {opportunity.organization} · {CATEGORY_LABELS[opportunity.category]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/opportunities/${opportunity.id}/edit`}
            className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
          >
            Edit
          </Link>
          <DeleteOpportunityButton id={opportunity.id} />
        </div>
      </div>

      <div className="rounded-lg border border-neutral-200 bg-white p-5">
        <dl>
          <DetailRow
            label="Status"
            value={
              <div className="flex flex-wrap items-center gap-3">
                <StatusSelect id={opportunity.id} currentStatus={opportunity.status} />
                <StatusBadge status={opportunity.status} />
                <DeadlineBadge
                  deadline={opportunity.deadline}
                  status={opportunity.status}
                  showDays
                />
              </div>
            }
          />
          <DetailRow
            label="Category"
            value={CATEGORY_LABELS[opportunity.category]}
          />
          <DetailRow label="Organization" value={opportunity.organization} />
          <DetailRow
            label="Deadline"
            value={
              opportunity.deadline ? (
                <div className="space-y-0.5">
                  <div>
                    {formatDeadlineInTimezone(
                      opportunity.deadline,
                      opportunity.deadlineTimezone,
                    )}
                  </div>
                  <div className="text-xs text-neutral-500">
                    Timezone: {opportunity.deadlineTimezone}
                    {daysRemaining !== null && (
                      <>
                        {" · "}
                        {daysRemaining < 0
                          ? `${Math.abs(daysRemaining)} day(s) ago`
                          : daysRemaining === 0
                            ? "Due today"
                            : `${daysRemaining} day(s) remaining`}
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <span className="text-neutral-500">
                  No deadline (Timezone: {opportunity.deadlineTimezone})
                </span>
              )
            }
          />
          <DetailRow
            label="Location"
            value={opportunity.location ?? <span className="text-neutral-400">—</span>}
          />
          <DetailRow label="Remote" value={opportunity.isRemote ? "Yes" : "No"} />
          <DetailRow
            label="Stipend / Prize"
            value={
              opportunity.stipendOrPrize ?? <span className="text-neutral-400">—</span>
            }
          />
          <DetailRow
            label="Eligibility"
            value={opportunity.eligibility ?? <span className="text-neutral-400">—</span>}
          />
          <DetailRow
            label="Required Documents"
            value={
              opportunity.requiredDocuments.length > 0 ? (
                <ul className="list-inside list-disc space-y-0.5">
                  {opportunity.requiredDocuments.map((doc, idx) => (
                    <li key={`${doc}-${idx}`}>{doc}</li>
                  ))}
                </ul>
              ) : (
                <span className="text-neutral-400">None specified</span>
              )
            }
          />
          <DetailRow
            label="Source URL"
            value={
              opportunity.sourceUrl ? (
                <a
                  href={opportunity.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-blue-700 underline"
                >
                  {opportunity.sourceUrl}
                </a>
              ) : (
                <span className="text-neutral-400">—</span>
              )
            }
          />
          <DetailRow
            label="Notes"
            value={
              opportunity.notes ? (
                <p className="whitespace-pre-wrap">{opportunity.notes}</p>
              ) : (
                <span className="text-neutral-400">—</span>
              )
            }
          />
          <DetailRow
            label="Source Text"
            value={
              opportunity.sourceText ? (
                <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded bg-neutral-50 p-3 font-sans text-xs text-neutral-700">
                  {opportunity.sourceText}
                </pre>
              ) : (
                <span className="text-neutral-400">—</span>
              )
            }
          />
          <DetailRow
            label="Record Metadata"
            value={
              <span className="text-xs text-neutral-500">
                ID: {opportunity.id} · Created{" "}
                {formatDeadlineInTimezone(
                  opportunity.createdAt,
                  opportunity.deadlineTimezone,
                )}{" "}
                · Updated{" "}
                {formatDeadlineInTimezone(
                  opportunity.updatedAt,
                  opportunity.deadlineTimezone,
                )}
              </span>
            }
          />
        </dl>
      </div>
    </div>
  );
}
