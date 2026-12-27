// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { ApplicationPanel } from "@/components/application-panel";
import { DeleteOpportunityButton } from "@/components/delete-opportunity-button";
import { EligibilityPanel } from "@/components/eligibility-panel";
import { FitSummaryPanel } from "@/components/fit-summary-panel";
import { LocalizedDate } from "@/components/localized-date";
import { DeadlineBadge, StatusBadge } from "@/components/opportunity-badges";
import { RecommendationPanel } from "@/components/recommendation-panel";
import { SkillGapPanel } from "@/components/skill-gap-panel";
import { StatusSelect } from "@/components/status-select";
import { db } from "@/lib/db";
import { readSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  formatDeadlineInTimezone,
  getDaysRemaining,
  utcToZonedDateTimeLocal,
} from "@/lib/deadline";
import { CATEGORY_LABELS, isSafeHttpUrl } from "@/lib/validators/opportunity";
import { computeFitScore, profileFromRecord } from "@/lib/fit-score";
import { evaluateEligibility } from "@/lib/eligibility";
import { hasIntelligenceProfileData, profileIntelligenceFromRecord } from "@/lib/profile";
import { computeFitSummaryCacheKey } from "@/lib/ai/fit-summary";
import { isAiExtractionEnabled, isAiKeyConfigured } from "@/lib/ai/import-review";
import { computeRecommendation } from "@/lib/recommendation";
import { analyzeSkillGap } from "@/lib/skill-gap";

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
  return {
    title: `${opportunity.title} — OpportunityOS`,
    description: `${opportunity.organization} · ${CATEGORY_LABELS[opportunity.category]}`,
  };
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="grid gap-1 border-b border-base-100 py-3.5 last:border-b-0 sm:grid-cols-3 sm:gap-4 dark:border-base-800">
      <dt className="text-sm font-medium text-base-600 dark:text-base-400">{label}</dt>
      <dd className="text-sm text-base-900 sm:col-span-2 dark:text-base-100">{value}</dd>
    </div>
  );
}

export default async function OpportunityDetailPage({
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

  const daysRemaining = opportunity.deadline
    ? getDaysRemaining(opportunity.deadline)
    : null;

  const [profile, taskRows] = await Promise.all([
    db.userProfile.findUnique({ where: { userId: session.userId } }),
    db.applicationTask.findMany({
      where: { opportunityId: opportunity.id, userId: session.userId },
      orderBy: [{ completed: "asc" }, { dueDate: "asc" }],
    }),
  ]);
  const fit = computeFitScore(
    profile ? profileFromRecord(profile) : null,
    opportunity,
  );
  const intelligenceProfile = profileIntelligenceFromRecord(profile);
  const hasProfileData =
    intelligenceProfile !== null && hasIntelligenceProfileData(intelligenceProfile);
  const fitSummaryCacheKey =
    intelligenceProfile && hasProfileData
      ? computeFitSummaryCacheKey(intelligenceProfile, opportunity)
      : null;
  const cachedFitSummary =
    opportunity.aiFitSummary &&
    fitSummaryCacheKey &&
    opportunity.aiFitSummaryCacheKey === fitSummaryCacheKey
      ? {
          summary: opportunity.aiFitSummary,
          model: opportunity.aiFitSummaryModel,
          generatedAt: opportunity.aiFitSummaryGeneratedAt
            ? opportunity.aiFitSummaryGeneratedAt.toISOString()
            : null,
        }
      : null;
  const aiSummaryAvailable = isAiExtractionEnabled() && isAiKeyConfigured();
  const eligibility = evaluateEligibility(intelligenceProfile, opportunity.eligibility);
  const skillGap = analyzeSkillGap(intelligenceProfile, {
    title: opportunity.title,
    organization: opportunity.organization,
    category: opportunity.category,
    eligibility: opportunity.eligibility,
    notes: opportunity.notes,
    sourceText: opportunity.sourceText,
    requiredDocuments: opportunity.requiredDocuments,
    requiredSkills: opportunity.requiredSkills,
    deadline: opportunity.deadline,
  });
  const recommendation = computeRecommendation(intelligenceProfile, {
    id: opportunity.id,
    title: opportunity.title,
    organization: opportunity.organization,
    category: opportunity.category,
    deadline: opportunity.deadline,
    location: opportunity.location,
    isRemote: opportunity.isRemote,
    eligibility: opportunity.eligibility,
    notes: opportunity.notes,
    sourceText: opportunity.sourceText,
    sourceUrl: opportunity.sourceUrl,
    requiredDocuments: opportunity.requiredDocuments,
    requiredSkills: opportunity.requiredSkills,
    status: opportunity.status,
    applicationStage: opportunity.applicationStage,
  });
  const taskItems = taskRows.map((task) => ({
    id: task.id,
    title: task.title,
    kind: task.kind,
    completed: task.completed,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    opportunityId: task.opportunityId,
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/opportunities"
          className="inline-block text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
        >
          ← Back to opportunities
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            {opportunity.title}
          </h1>
          <DeadlineBadge
            deadline={opportunity.deadline}
            status={opportunity.status}
            showDays
          />
        </div>
        <p className="text-sm text-base-600 dark:text-base-300">
          {opportunity.organization} · {CATEGORY_LABELS[opportunity.category]}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section
            aria-labelledby="details-heading"
            className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
          >
            <h2
              id="details-heading"
              className="mb-2 text-base font-semibold text-base-900 dark:text-base-100"
            >
              Opportunity Details
            </h2>
            <dl>
              <DetailRow
                label="Category"
                value={CATEGORY_LABELS[opportunity.category]}
              />
              <DetailRow label="Organization" value={opportunity.organization} />
              <DetailRow
                label="Deadline"
                value={
                  opportunity.deadline ? (
                    <div className="space-y-1">
                      <div className="font-medium">
                        <LocalizedDate
                          dateIso={opportunity.deadline.toISOString()}
                          timeZone={opportunity.deadlineTimezone}
                          fallback={formatDeadlineInTimezone(
                            opportunity.deadline,
                            opportunity.deadlineTimezone,
                          )}
                        />
                      </div>
                      <div className="text-xs text-base-600 dark:text-base-400">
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
                    <span className="text-base-600 dark:text-base-400">
                      No deadline (Timezone: {opportunity.deadlineTimezone})
                    </span>
                  )
                }
              />
              <DetailRow
                label="Location"
                value={
                  opportunity.location ?? (
                    <span className="text-base-500 dark:text-base-400">Not specified</span>
                  )
                }
              />
              <DetailRow label="Remote" value={opportunity.isRemote ? "Yes" : "No"} />
              <DetailRow
                label="Stipend / Prize"
                value={
                  opportunity.stipendOrPrize ?? (
                    <span className="text-base-500 dark:text-base-400">Not specified</span>
                  )
                }
              />
              <DetailRow
                label="Eligibility"
                value={
                  opportunity.eligibility ?? (
                    <span className="text-base-500 dark:text-base-400">Not specified</span>
                  )
                }
              />
              <DetailRow
                label="Required Documents"
                value={
                  (opportunity.requiredDocuments as string[]).length > 0 ? (
                    <ul className="list-inside list-disc space-y-0.5">
                      {(opportunity.requiredDocuments as string[]).map((doc, idx) => (
                        <li key={`${doc}-${idx}`}>{doc}</li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-base-500 dark:text-base-400">None specified</span>
                  )
                }
              />
              <DetailRow
                label="Source URL"
                value={
                  opportunity.sourceUrl ? (
                    isSafeHttpUrl(opportunity.sourceUrl) ? (
                      <a
                        href={opportunity.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all font-medium text-accent-600 underline hover:text-accent-700 dark:text-accent-400 dark:hover:text-accent-300"
                      >
                        {opportunity.sourceUrl}
                      </a>
                    ) : (
                      <span className="break-all text-base-700 dark:text-base-300">
                        {opportunity.sourceUrl}
                      </span>
                    )
                  ) : (
                    <span className="text-base-500 dark:text-base-400">Not provided</span>
                  )
                }
              />
              <DetailRow
                label="Notes"
                value={
                  opportunity.notes ? (
                    <p className="whitespace-pre-wrap">{opportunity.notes}</p>
                  ) : (
                    <span className="text-base-500 dark:text-base-400">No notes yet</span>
                  )
                }
              />
            </dl>
          </section>

          <section
            aria-labelledby="source-text-heading"
            className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
          >
            <h2
              id="source-text-heading"
              className="mb-2 text-base font-semibold text-base-900 dark:text-base-100"
            >
              Source Text
            </h2>
            {opportunity.sourceText ? (
              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg bg-base-50 p-3 font-sans text-xs text-base-800 dark:bg-base-950 dark:text-base-200">
                {opportunity.sourceText}
              </pre>
            ) : (
              <p className="text-sm text-base-500 dark:text-base-400">
                No raw source text saved.
              </p>
            )}
          </section>

          <RecommendationPanel result={recommendation} />

          <EligibilityPanel result={eligibility} />

          <SkillGapPanel gap={skillGap} opportunityId={opportunity.id} />

          <ApplicationPanel
            opportunityId={opportunity.id}
            stage={opportunity.applicationStage}
            applicationNotes={opportunity.applicationNotes ?? ""}
            interviewDate={utcToZonedDateTimeLocal(
              opportunity.interviewDate,
              opportunity.deadlineTimezone,
            )}
            outcomeNotes={opportunity.outcomeNotes ?? ""}
            timezone={opportunity.deadlineTimezone}
            tasks={taskItems}
          />
        </div>

        <aside className="space-y-4 lg:col-span-1">
          <section
            aria-labelledby="fit-score-heading"
            className="space-y-3 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
          >
            <h2
              id="fit-score-heading"
              className="text-base font-semibold text-base-900 dark:text-base-100"
            >
              Fit Score
            </h2>
            {fit ? (
              <>
                <p className="flex items-baseline gap-1">
                  <span className="text-3xl font-semibold text-accent-700 dark:text-accent-300">
                    {fit.score}
                  </span>
                  <span className="text-sm text-base-600 dark:text-base-300">
                    / 100
                  </span>
                </p>
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-base-700 dark:text-base-300">
                  {fit.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <p className="text-xs text-base-500 dark:text-base-400">
                  Computed from your profile and the saved fields only.
                </p>
                <Link
                  href="/profile"
                  className="inline-block text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
                >
                  Edit profile
                </Link>
              </>
            ) : (
              <p className="text-sm text-base-600 dark:text-base-300">
                Add your profile to see your fit score.{" "}
                <Link
                  href="/profile"
                  className="font-medium text-accent-600 hover:underline dark:text-accent-400"
                >
                  Set up profile
                </Link>
              </p>
            )}
          </section>

          <FitSummaryPanel
            opportunityId={opportunity.id}
            initialSummary={cachedFitSummary}
            hasProfile={hasProfileData}
            aiAvailable={aiSummaryAvailable}
          />

          <section
            aria-labelledby="status-actions-heading"
            className="space-y-4 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="status-actions-heading"
                className="text-base font-semibold text-base-900 dark:text-base-100"
              >
                Status & Actions
              </h2>
              <StatusBadge status={opportunity.status} />
            </div>

            <div className="space-y-1.5">
              <span
                id="detail-status-label"
                className="block text-xs font-medium text-base-600 dark:text-base-300"
              >
                Update status
              </span>
              <StatusSelect
                id={opportunity.id}
                currentStatus={opportunity.status}
                labelId="detail-status-label"
              />
            </div>

            <div className="space-y-2 border-t border-base-200 pt-4 dark:border-base-800">
              {opportunity.deadline && (
                <a
                  href={`/opportunities/${opportunity.id}/calendar`}
                  download
                  className="block w-full rounded-md border border-base-300 px-3.5 py-2 text-center text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
                >
                  Add deadline to calendar (.ics)
                </a>
              )}
              <Link
                href={`/opportunities/${opportunity.id}/edit`}
                className="block w-full rounded-md bg-accent-600 px-3.5 py-2 text-center text-sm font-medium text-white hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-500"
              >
                Edit opportunity
              </Link>
              <DeleteOpportunityButton id={opportunity.id} />
            </div>
          </section>

          <section
            aria-labelledby="record-metadata-heading"
            className="space-y-2 rounded-xl border border-base-200 bg-white p-5 text-xs text-base-600 dark:border-base-800 dark:bg-base-900 dark:text-base-300"
          >
            <h2
              id="record-metadata-heading"
              className="text-sm font-semibold text-base-900 dark:text-base-100"
            >
              Record Metadata
            </h2>
            <p>
              <span className="font-medium">ID:</span> {opportunity.id}
            </p>
            <p>
              <span className="font-medium">Created:</span>{" "}
              <LocalizedDate
                dateIso={opportunity.createdAt.toISOString()}
                timeZone={opportunity.deadlineTimezone}
              />{" "}
              ({opportunity.deadlineTimezone})
            </p>
            <p>
              <span className="font-medium">Updated:</span>{" "}
              <LocalizedDate
                dateIso={opportunity.updatedAt.toISOString()}
                timeZone={opportunity.deadlineTimezone}
              />{" "}
              ({opportunity.deadlineTimezone})
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
