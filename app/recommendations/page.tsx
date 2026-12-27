// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DbSetupBanner } from "@/components/db-setup-banner";
import { EligibilityBadge } from "@/components/eligibility-panel";
import { readSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { profileIntelligenceFromRecord, hasIntelligenceProfileData } from "@/lib/profile";
import { rankOpportunities } from "@/lib/recommendation";
import { getDaysRemaining } from "@/lib/deadline";
import {
  CATEGORY_LABELS,
  type CategoryValue,
} from "@/lib/validators/opportunity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recommended Matches — OpportunityOS",
  description:
    "Transparent opportunity ranking with score breakdowns, reasons, and missing qualifications.",
};

export default async function RecommendationsPage() {
  const session = await readSession();
  if (!session) {
    redirect("/login");
  }
  const isDbConfigured = Boolean(process.env.DATABASE_URL);
  const now = new Date();

  let profile = null;
  let opportunities: Array<{
    id: string;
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
    applicationStage: string;
  }> = [];

  if (isDbConfigured) {
    try {
      const [profileRecord, records] = await Promise.all([
        db.userProfile.findUnique({ where: { userId: session.userId } }),
        db.opportunity.findMany({
          where: { userId: session.userId },
          orderBy: [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
        }),
      ]);
      profile = profileIntelligenceFromRecord(profileRecord);
      opportunities = records as unknown as typeof opportunities;
    } catch (error) {
      console.error("RecommendationsPage database query failed:", error);
      throw new Error("Unable to load recommendations from the database.");
    }
  }

  const ranked = rankOpportunities(profile, opportunities, now);
  const hasProfile = hasIntelligenceProfileData(profile);

  return (
    <div className="space-y-6">
      {!isDbConfigured && <DbSetupBanner />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
            Recommended Matches
          </h1>
          <p className="mt-1 text-sm text-base-600 dark:text-base-300">
            Ranked with fixed, published rules: eligibility (30), skills (25),
            career goals (10), interests (10), deadline urgency (10), and source
            confidence (15). Factors without data are excluded from the score.
          </p>
        </div>
        <Link
          href="/profile"
          className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400"
        >
          Edit profile
        </Link>
      </div>

      {!hasProfile || ranked.length === 0 ? (
        <section className="rounded-xl border border-dashed border-base-300 bg-white p-8 text-center dark:border-base-700 dark:bg-base-900">
          <p className="text-sm font-medium text-base-900 dark:text-base-100">
            {opportunities.length === 0
              ? "No opportunities to rank yet."
              : !hasProfile
                ? "Add your profile or import a resume to rank opportunities."
                : "No active opportunities to rank. Selected, rejected, and closed opportunities are excluded."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {opportunities.length === 0 && (
              <Link
                href="/opportunities/import"
                className="rounded-md bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700"
              >
                Import opportunity
              </Link>
            )}
            <Link
              href="/resume"
              className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
            >
              Import resume PDF
            </Link>
            <Link
              href="/profile"
              className="rounded-md border border-base-300 px-4 py-2 text-sm font-medium text-base-800 hover:bg-base-100 dark:border-base-700 dark:text-base-100 dark:hover:bg-base-800"
            >
              Edit profile
            </Link>
          </div>
        </section>
      ) : (
        <ol className="space-y-4">
          {ranked.map(({ opportunity, recommendation }, index) => (
            <li
              key={opportunity.id}
              className="rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-base-600 dark:text-base-300">
                    #{index + 1} · {CATEGORY_LABELS[opportunity.category]}
                  </p>
                  <h2 className="mt-0.5 text-lg font-semibold text-base-900 dark:text-base-100">
                    <Link
                      href={`/opportunities/${opportunity.id}`}
                      className="hover:text-accent-600 hover:underline dark:hover:text-accent-400"
                    >
                      {opportunity.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-base-600 dark:text-base-300">
                    {opportunity.organization}
                    {opportunity.deadline
                      ? (() => {
                          const days = getDaysRemaining(opportunity.deadline, now);
                          return days < 0
                            ? ` · deadline passed ${Math.abs(days)} day(s) ago`
                            : ` · ${days} day(s) left`;
                        })()
                      : " · no deadline saved"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <EligibilityBadge status={recommendation.eligibility.status} />
                  <span className="rounded-full border border-accent-200 bg-accent-50 px-3 py-1 text-sm font-semibold text-accent-800 dark:border-accent-700 dark:bg-accent-900/40 dark:text-accent-100">
                    Match {recommendation.score}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
                    Score breakdown
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-base-700 dark:text-base-300">
                    {recommendation.components.map((component) => (
                      <li key={component.key} className="flex items-start justify-between gap-2">
                        <span>
                          <span className="font-medium text-base-900 dark:text-base-100">
                            {component.label}
                          </span>
                          {" — "}
                          {component.explanation}
                        </span>
                        <span className="shrink-0 font-medium">
                          {component.status === "unknown"
                            ? "no data"
                            : `${component.earnedPoints}/${component.maxPoints}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
                      Why recommended
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-base-700 dark:text-base-300">
                      {recommendation.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                  {recommendation.missingQualifications.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
                        Missing qualifications or checks
                      </h3>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-amber-800 dark:text-amber-200">
                        {recommendation.missingQualifications.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
