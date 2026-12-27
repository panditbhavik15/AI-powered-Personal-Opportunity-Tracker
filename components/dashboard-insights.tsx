// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { EligibilityBadge } from "@/components/eligibility-panel";
import { evaluateEligibility } from "@/lib/eligibility";
import {
  analyzeSkillGap,
  type MissingSkill,
} from "@/lib/skill-gap";
import {
  buildNextActions,
  computeApplicationAnalytics,
  computeWeeklyProgress,
  APPLICATION_STAGE_LABELS,
  APPLICATION_STAGES,
  type ApplicationRecord,
  type ApplicationStageValue,
  type ApplicationTaskRecord,
} from "@/lib/applications";
import {
  rankOpportunities,
  type RecommendationOpportunity,
} from "@/lib/recommendation";
import { getDaysRemaining } from "@/lib/deadline";
import { hasIntelligenceProfileData, type IntelligenceProfile } from "@/lib/profile";
import {
  CATEGORY_LABELS,
  type CategoryValue,
} from "@/lib/validators/opportunity";

export interface DashboardOpportunity extends ApplicationRecord {
  title: string;
  organization: string;
  category: CategoryValue;
  deadline: Date | null;
  deadlineTimezone: string;
  location: string | null;
  isRemote: boolean;
  eligibility: string | null;
  notes: string | null;
  sourceText: string | null;
  sourceUrl: string | null;
  requiredDocuments: unknown;
  requiredSkills: unknown;
  status: string;
  applicationStage: ApplicationStageValue;
  applicationNotes?: string | null;
  interviewDate: Date | null;
  outcomeNotes?: string | null;
  appliedAt: Date | null;
  outcomeAt: Date | null;
  stageUpdatedAt: Date;
  createdAt: Date;
}

function asRecommendationOpportunity(item: DashboardOpportunity): RecommendationOpportunity {
  return {
    id: item.id,
    title: item.title,
    organization: item.organization,
    category: item.category,
    deadline: item.deadline,
    location: item.location,
    isRemote: item.isRemote,
    eligibility: item.eligibility,
    notes: item.notes,
    sourceText: item.sourceText,
    sourceUrl: item.sourceUrl,
    requiredDocuments: item.requiredDocuments,
    requiredSkills: item.requiredSkills,
    status: item.status,
    applicationStage: item.applicationStage,
  };
}

const SIGNAL_TONE: Record<string, string> = {
  high: "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  medium:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  low: "border-base-300 bg-base-50 text-base-700 dark:border-base-700 dark:bg-base-950 dark:text-base-300",
};

export function DashboardInsights({
  opportunities,
  profile,
  tasks,
  now,
}: {
  opportunities: DashboardOpportunity[];
  profile: IntelligenceProfile | null;
  tasks: ApplicationTaskRecord[];
  now: Date;
}) {
  const hasProfile = hasIntelligenceProfileData(profile);
  const ranked = rankOpportunities(
    profile,
    opportunities.map(asRecommendationOpportunity),
    now,
  );
  const topMatches = ranked.slice(0, 3);

  const deadlineSorted = [...opportunities]
    .filter((item) => !["SELECTED", "REJECTED"].includes(item.applicationStage))
    .sort((a, b) => {
      const aTime = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const bTime = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      return aTime - bTime;
    })
    .slice(0, 5);

  const eligibilitySummaries = deadlineSorted.map((item) => ({
    item,
    result: evaluateEligibility(profile, item.eligibility, now),
  }));

  const skillGapCounts = new Map<
    string,
    { skill: string; count: number; importance: MissingSkill["importance"] }
  >();
  for (const item of opportunities.slice(0, 12)) {
    if (["SELECTED", "REJECTED"].includes(item.applicationStage)) continue;
    const gap = analyzeSkillGap(profile, {
      title: item.title,
      organization: item.organization,
      category: item.category,
      eligibility: item.eligibility,
      notes: item.notes,
      sourceText: item.sourceText,
      requiredDocuments: item.requiredDocuments,
      requiredSkills: item.requiredSkills,
      deadline: item.deadline,
    }, now);
    for (const missing of gap.missingSkills) {
      const existing = skillGapCounts.get(missing.key);
      if (!existing) {
        skillGapCounts.set(missing.key, {
          skill: missing.skill,
          count: 1,
          importance: missing.importance,
        });
      } else {
        existing.count += 1;
        if (missing.importance === "high") existing.importance = "high";
      }
    }
  }
  const topSkillGaps = [...skillGapCounts.values()]
    .sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 } as const;
      return rank[a.importance] - rank[b.importance] || b.count - a.count;
    })
    .slice(0, 6);

  const analytics = computeApplicationAnalytics(
    opportunities,
    tasks,
    now,
  );
  const weekly = computeWeeklyProgress(opportunities, tasks, now);
  const nextActions = buildNextActions({
    records: opportunities,
    tasks,
    profile,
    recommendations: ranked.slice(0, 5).map((item) => ({
      opportunityId: item.opportunity.id,
      score: item.recommendation.score,
      reasons: item.recommendation.reasons,
    })),
    now,
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="next-actions-heading"
          className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
        >
          <h2
            id="next-actions-heading"
            className="text-lg font-semibold text-base-900 dark:text-base-100"
          >
            Recommended next actions
          </h2>
          {nextActions.length === 0 ? (
            <p className="mt-3 text-sm text-base-600 dark:text-base-300">
              Nothing urgent right now. Add an opportunity or a preparation task to
              keep moving.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {nextActions.map((action) => (
                <li
                  key={`${action.title}-${action.href}`}
                  className="rounded-lg border border-base-200 p-3 dark:border-base-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link
                      href={action.href}
                      className="text-sm font-medium text-base-900 hover:text-accent-600 hover:underline dark:text-base-100 dark:hover:text-accent-400"
                    >
                      {action.title}
                    </Link>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${SIGNAL_TONE[action.priority]}`}
                    >
                      {action.priority}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-base-600 dark:text-base-300">
                    {action.detail}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="pipeline-heading"
          className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="pipeline-heading"
              className="text-lg font-semibold text-base-900 dark:text-base-100"
            >
              Application pipeline
            </h2>
            <Link
              href="/applications"
              className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-400"
            >
              Open command center
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {APPLICATION_STAGES.map((stage) => (
              <Link
                key={stage}
                href={`/applications?stage=${stage}`}
                className="rounded-lg border border-base-200 p-2.5 hover:border-accent-500 dark:border-base-800"
              >
                <p className="text-[11px] font-medium text-base-600 dark:text-base-300">
                  {APPLICATION_STAGE_LABELS[stage]}
                </p>
                <p className="text-xl font-semibold text-base-900 dark:text-base-100">
                  {analytics.byStage[stage]}
                </p>
              </Link>
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-base-200 pt-3 text-sm dark:border-base-800">
            <div>
              <dt className="text-xs text-base-600 dark:text-base-300">Weekly progress: tasks done</dt>
              <dd className="font-semibold text-base-900 dark:text-base-100">{weekly.tasksCompleted}</dd>
            </div>
            <div>
              <dt className="text-xs text-base-600 dark:text-base-300">Stage changes this week</dt>
              <dd className="font-semibold text-base-900 dark:text-base-100">{weekly.stageChanges}</dd>
            </div>
            <div>
              <dt className="text-xs text-base-600 dark:text-base-300">Deadlines in 7 days</dt>
              <dd className="font-semibold text-base-900 dark:text-base-100">{weekly.deadlinesInNextSevenDays}</dd>
            </div>
            <div>
              <dt className="text-xs text-base-600 dark:text-base-300">Interviews in 7 days</dt>
              <dd className="font-semibold text-base-900 dark:text-base-100">{weekly.interviewsInNextSevenDays}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section
        aria-labelledby="top-matches-heading"
        className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="top-matches-heading"
            className="text-lg font-semibold text-base-900 dark:text-base-100"
          >
            Top matches for you
          </h2>
          <Link
            href="/recommendations"
            className="text-xs font-medium text-accent-600 hover:underline dark:text-accent-400"
          >
            See all ranked matches
          </Link>
        </div>
        {!hasProfile ? (
          <p className="mt-3 text-sm text-base-600 dark:text-base-300">
            Add your profile or import your resume to rank opportunities with a
            transparent score.{" "}
            <Link href="/resume" className="font-medium text-accent-600 underline dark:text-accent-400">
              Import resume PDF
            </Link>{" "}
            or{" "}
            <Link href="/profile" className="font-medium text-accent-600 underline dark:text-accent-400">
              edit profile
            </Link>
            .
          </p>
        ) : topMatches.length === 0 ? (
          <p className="mt-3 text-sm text-base-600 dark:text-base-300">
            No scored matches yet. Add opportunities to see ranked suggestions.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 md:grid-cols-3">
            {topMatches.map(({ opportunity, recommendation }) => (
              <li
                key={opportunity.id}
                className="space-y-2 rounded-lg border border-base-200 p-4 dark:border-base-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-base-600 dark:text-base-300">
                    {CATEGORY_LABELS[opportunity.category]}
                  </span>
                  <span className="rounded-full border border-accent-200 bg-accent-50 px-2.5 py-0.5 text-xs font-semibold text-accent-800 dark:border-accent-700 dark:bg-accent-900/40 dark:text-accent-100">
                    Match {recommendation.score}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
                  <Link
                    href={`/opportunities/${opportunity.id}`}
                    className="hover:text-accent-600 hover:underline dark:hover:text-accent-400"
                  >
                    {opportunity.title}
                  </Link>
                </h3>
                <p className="text-xs text-base-600 dark:text-base-300">
                  {opportunity.organization}
                </p>
                <EligibilityBadge status={recommendation.eligibility.status} />
                <p className="text-xs text-base-700 dark:text-base-300">
                  {recommendation.reasons[0]}
                </p>
                {recommendation.missingQualifications.length > 0 && (
                  <p className="text-xs text-amber-800 dark:text-amber-200">
                    Check: {recommendation.missingQualifications[0]}
                  </p>
                )}
                <p className="text-xs text-base-500 dark:text-base-400">
                  {recommendation.earnedPoints} of {recommendation.availablePoints} points from saved data
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="eligibility-summaries-heading"
          className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
        >
          <h2
            id="eligibility-summaries-heading"
            className="text-lg font-semibold text-base-900 dark:text-base-100"
          >
            Eligibility summaries
          </h2>
          {eligibilitySummaries.length === 0 ? (
            <p className="mt-3 text-sm text-base-600 dark:text-base-300">
              Add an active opportunity to see eligibility checks.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {eligibilitySummaries.map(({ item, result }) => (
                <li key={item.id} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/opportunities/${item.id}`}
                      className="text-sm font-medium text-base-900 hover:text-accent-600 hover:underline dark:text-base-100 dark:hover:text-accent-400"
                    >
                      {item.title}
                    </Link>
                    <EligibilityBadge status={result.status} />
                  </div>
                  <p className="text-xs text-base-600 dark:text-base-300">
                    {result.summary}
                    {item.deadline
                      ? ` · ${Math.max(0, getDaysRemaining(item.deadline, now))} day(s) left`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="skill-gaps-heading"
          className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
        >
          <h2
            id="skill-gaps-heading"
            className="text-lg font-semibold text-base-900 dark:text-base-100"
          >
            Top skill gaps
          </h2>
          {topSkillGaps.length === 0 ? (
            <p className="mt-3 text-sm text-base-600 dark:text-base-300">
              No missing required skills were detected in your saved listings.
            </p>
          ) : (
            <>
              <ul className="mt-3 flex flex-wrap gap-2">
                {topSkillGaps.map((gap) => (
                  <li
                    key={gap.skill}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${SIGNAL_TONE[gap.importance]}`}
                  >
                    {gap.skill} · {gap.count} listing{gap.count === 1 ? "" : "s"} ·{" "}
                    {gap.importance} priority
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-base-600 dark:text-base-300">
                Open an opportunity to see its personalized learning roadmap and
                preparation checklist.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
