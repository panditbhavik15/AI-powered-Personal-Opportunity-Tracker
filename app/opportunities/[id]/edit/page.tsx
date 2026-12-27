// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { OpportunityForm } from "@/components/opportunity-form";
import { updateOpportunityAction } from "@/lib/actions/opportunity";
import { db } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { utcToZonedDateTimeLocal } from "@/lib/deadline";

export const dynamic = "force-dynamic";

const getOpportunity = cache(async (id: string) => {
  return db.opportunity.findUnique({ where: { id } });
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const session = await readSession();
  if (!session) {
    notFound();
  }
  const opportunity = await getOpportunity(id);
  if (!opportunity || opportunity.userId !== session.userId) {
    notFound();
  }
  return { title: `Edit ${opportunity.title} — OpportunityOS` };
}

export default async function EditOpportunityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }
  const opportunity = await getOpportunity(id);
  if (!opportunity || opportunity.userId !== session.userId) {
    notFound();
  }

  const boundUpdateAction = updateOpportunityAction.bind(null, opportunity.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Edit Opportunity
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            {opportunity.title}
          </p>
        </div>
        <Link
          href={`/opportunities/${opportunity.id}`}
          className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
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
          requiredDocuments: (opportunity.requiredDocuments as string[]).join(", "),
          requiredSkills: ((opportunity.requiredSkills as string[] | null) ?? []).join(", "),
          sourceUrl: opportunity.sourceUrl ?? "",
          sourceText: opportunity.sourceText ?? "",
          notes: opportunity.notes ?? "",
        }}
      />
    </div>
  );
}
