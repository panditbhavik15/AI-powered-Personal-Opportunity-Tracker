"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import {
  computeFitSummaryCacheKey,
  FIT_SUMMARY_RATE_LIMIT,
  FIT_SUMMARY_RATE_WINDOW_MS,
  generateFitSummary,
} from "@/lib/ai/fit-summary";
import {
  isAiExtractionEnabled,
  isAiKeyConfigured,
} from "@/lib/ai/import-review";
import { computeFitScore, profileFromRecord } from "@/lib/fit-score";
import {
  hasIntelligenceProfileData,
  profileIntelligenceFromRecord,
} from "@/lib/profile";
import { checkRateLimit } from "@/lib/rate-limit";
import { opportunityIdSchema } from "@/lib/validators/opportunity";

export interface FitSummaryActionState {
  error?: string;
  summary?: string;
  model?: string;
  generatedAt?: string;
  cached?: boolean;
}

const AI_OFF_MESSAGE =
  "AI fit summaries are off on this server. Add an AI key on the server to generate one.";

export async function generateFitSummaryAction(
  prevState: FitSummaryActionState,
  formData: FormData,
  env: NodeJS.ProcessEnv = process.env,
): Promise<FitSummaryActionState> {
  const parsedId = opportunityIdSchema.safeParse(formData.get("opportunityId"));
  if (!parsedId.success) {
    return { ...prevState, error: "Invalid opportunity ID." };
  }

  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return { ...prevState, error: "Please sign in to continue." };
  }

  try {
    const opportunity = await db.opportunity.findUnique({
      where: { id: parsedId.data },
    });
    if (!opportunity || opportunity.userId !== userId) {
      return { ...prevState, error: "Opportunity not found." };
    }

    const profileRecord = await db.userProfile.findUnique({
      where: { userId },
    });
    const profile = profileIntelligenceFromRecord(profileRecord);
    if (!profile || !hasIntelligenceProfileData(profile)) {
      return {
        ...prevState,
        error: "Add your profile before generating a fit summary.",
      };
    }

    const cacheKey = computeFitSummaryCacheKey(profile, opportunity);
    if (
      opportunity.aiFitSummary &&
      opportunity.aiFitSummaryCacheKey === cacheKey
    ) {
      return {
        summary: opportunity.aiFitSummary,
        model: opportunity.aiFitSummaryModel ?? undefined,
        generatedAt: opportunity.aiFitSummaryGeneratedAt?.toISOString(),
        cached: true,
      };
    }

    if (!isAiExtractionEnabled(env) || !isAiKeyConfigured(env)) {
      return { ...prevState, error: AI_OFF_MESSAGE };
    }

    const limit = checkRateLimit(
      `ai-fit-summary:${userId}`,
      FIT_SUMMARY_RATE_LIMIT,
      FIT_SUMMARY_RATE_WINDOW_MS,
    );
    if (!limit.allowed) {
      return {
        ...prevState,
        error: `Too many AI summary requests. Try again in ${limit.retryAfterSeconds} seconds.`,
      };
    }

    const fit = computeFitScore(
      profileRecord ? profileFromRecord(profileRecord) : null,
      opportunity,
    );
    const generated = await generateFitSummary(profile, opportunity, fit, {
      env,
    });
    if (!generated.ok) {
      return { ...prevState, error: generated.message };
    }

    const generatedAt = new Date();
    await db.opportunity.update({
      where: { id: opportunity.id },
      data: {
        aiFitSummary: generated.summary,
        aiFitSummaryCacheKey: cacheKey,
        aiFitSummaryModel: generated.model,
        aiFitSummaryGeneratedAt: generatedAt,
      },
    });

    revalidatePath(`/opportunities/${opportunity.id}`);
    return {
      summary: generated.summary,
      model: generated.model,
      generatedAt: generatedAt.toISOString(),
      cached: false,
    };
  } catch {
    return {
      ...prevState,
      error: "Could not generate a fit summary right now. Try again later.",
    };
  }
}
