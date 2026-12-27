// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import type { SkillGapResult } from "@/lib/skill-gap";
import type { SkillImportance } from "@/lib/skills";
import { PrepTasksButton } from "@/components/prep-tasks-button";

const IMPORTANCE_TONE: Record<SkillImportance, string> = {
  high: "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  medium:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  low: "border-base-300 bg-base-50 text-base-700 dark:border-base-700 dark:bg-base-950 dark:text-base-300",
};

const URGENCY_LABEL: Record<SkillGapResult["urgency"], string> = {
  expired: "Deadline passed",
  critical: "Short deadline (7 days or less)",
  soon: "Deadline within 30 days",
  normal: "Deadline over 30 days away",
  unknown: "No deadline saved",
};

function shortDate(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

export function SkillGapPanel({
  gap,
  opportunityId,
}: {
  gap: SkillGapResult;
  opportunityId?: string;
}) {
  return (
    <section
      aria-labelledby="skill-gap-heading"
      className="space-y-4 rounded-xl border border-base-200 bg-white p-5 dark:border-base-800 dark:bg-base-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="skill-gap-heading"
          className="text-base font-semibold text-base-900 dark:text-base-100"
        >
          Skill Gap &amp; Preparation Plan
        </h2>
        <span className="rounded-full border border-base-300 px-2.5 py-0.5 text-xs font-medium text-base-700 dark:border-base-700 dark:text-base-300">
          {URGENCY_LABEL[gap.urgency]}
        </span>
      </div>

      <p className="text-sm text-base-700 dark:text-base-300">{gap.summary}</p>

      {gap.requiredSkills.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
              Skills you already have
            </h3>
            {gap.matchedSkills.length === 0 ? (
              <p className="mt-1 text-xs text-base-600 dark:text-base-300">
                No required skills matched your profile yet.
              </p>
            ) : (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {gap.matchedSkills.map((item) => (
                  <li
                    key={item.key}
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                  >
                    {item.skill}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
              Missing skills
            </h3>
            {gap.missingSkills.length === 0 ? (
              <p className="mt-1 text-xs text-base-600 dark:text-base-300">
                No missing skills were detected.
              </p>
            ) : (
              <ul className="mt-1.5 space-y-1.5">
                {gap.missingSkills.map((item) => (
                  <li key={item.key} className="text-xs text-base-700 dark:text-base-300">
                    <span className="font-medium text-base-900 dark:text-base-100">
                      {item.skill}
                    </span>{" "}
                    <span
                      className={`rounded-full border px-1.5 py-0.5 text-[11px] font-medium ${IMPORTANCE_TONE[item.importance]}`}
                    >
                      {item.importance} importance
                    </span>{" "}
                    · about {item.estimatedHours} hours
                    <span className="mt-0.5 block text-base-600 dark:text-base-400">
                      Evidence: &ldquo;{item.evidence.length > 140 ? `${item.evidence.slice(0, 137)}...` : item.evidence}&rdquo;
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {gap.missingSkills.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
            Personalized learning roadmap
          </h3>
          <ol className="mt-2 space-y-3">
            {gap.roadmap.map((step) => (
              <li
                key={step.skill}
                className="rounded-lg border border-base-200 p-3 text-sm dark:border-base-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-base-900 dark:text-base-100">
                    {step.skill}
                  </span>
                  <span className="text-xs text-base-600 dark:text-base-300">
                    {step.importance} importance · {step.estimatedHours}h
                    {step.targetDate ? ` · target ${shortDate(step.targetDate)}` : ""}
                  </span>
                </div>
                <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-xs text-base-700 dark:text-base-300">
                  {step.steps.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
                <p className="mt-1 text-xs text-base-600 dark:text-base-400">{step.note}</p>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-base-900 dark:text-base-100">
            Preparation checklist
          </h3>
          {opportunityId && <PrepTasksButton opportunityId={opportunityId} />}
        </div>
        <ul className="mt-2 space-y-2">
          {gap.checklist.map((item) => (
            <li
              key={item.id}
              className="rounded-lg border border-base-200 p-3 text-sm dark:border-base-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-base-900 dark:text-base-100">
                  {item.title}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${IMPORTANCE_TONE[item.priority]}`}
                >
                  {item.priority} priority
                </span>
              </div>
              <p className="mt-1 text-xs text-base-700 dark:text-base-300">
                {item.description}
              </p>
              {item.dueDate && (
                <p className="mt-1 text-xs text-base-500 dark:text-base-400">
                  Target date: {shortDate(item.dueDate)}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
