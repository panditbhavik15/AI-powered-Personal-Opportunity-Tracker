import Link from "next/link";
import { notFound } from "next/navigation";
import { OpportunityForm } from "@/components/opportunity-form";
import { updateOpportunityAction } from "@/lib/actions/opportunity";
import { db } from "@/lib/db";
import { utcToZonedDateTimeLocal } from "@/lib/deadline";

export const dynamic = "force-dynamic";

export default async function EditOpportunityPage({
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

  const boundUpdateAction = updateOpportunityAction.bind(null, opportunity.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Edit Opportunity</h1>
          <p className="text-sm text-neutral-600">{opportunity.title}</p>
        </div>
        <Link
          href={`/opportunities/${opportunity.id}`}
          className="text-sm text-neutral-600 hover:underline"
        >
          Back to detail
        </Link>
      </div>

      <OpportunityForm
        action={boundUpdateAction}
        submitLabel="Save Changes"
        cancelHref={`/opportunities/${opportunity.id}`}
        initialValues={{
          title: opportunity.title,
          organization: opportunity.organization,
          category: opportunity.category,
          status: opportunity.status,
          deadline: utcToZonedDateTimeLocal(
            opportunity.deadline,
            opportunity.deadlineTimezone,
          ),
          deadlineTimezone: opportunity.deadlineTimezone,
          location: opportunity.location ?? "",
          isRemote: opportunity.isRemote,
          stipendOrPrize: opportunity.stipendOrPrize ?? "",
          eligibility: opportunity.eligibility ?? "",
          requiredDocuments: opportunity.requiredDocuments.join(", "),
          sourceUrl: opportunity.sourceUrl ?? "",
          sourceText: opportunity.sourceText ?? "",
          notes: opportunity.notes ?? "",
        }}
      />
    </div>
  );
}
