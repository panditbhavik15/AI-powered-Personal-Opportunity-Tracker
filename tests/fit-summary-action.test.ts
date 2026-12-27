import { beforeEach, describe, expect, it, vi } from "vitest";

const mockFindOpportunity = vi.fn();
const mockUpdateOpportunity = vi.fn();
const mockFindProfile = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    opportunity: {
      findUnique: mockFindOpportunity,
      update: mockUpdateOpportunity,
    },
    userProfile: { findUnique: mockFindProfile },
  },
}));

const mockRequireUserId = vi.fn();
vi.mock("@/lib/auth", () => ({ requireUserId: mockRequireUserId }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const mockGenerateFitSummary = vi.fn();
vi.mock("@/lib/ai/fit-summary", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/fit-summary")>();
  return {
    ...actual,
    generateFitSummary: (...args: unknown[]) => mockGenerateFitSummary(...args),
  };
});

const { generateFitSummaryAction } = await import("@/lib/actions/fit-summary");
const { computeFitSummaryCacheKey } = await import("@/lib/ai/fit-summary");
const { profileIntelligenceFromRecord } = await import("@/lib/profile");
const { resetAllRateLimits } = await import("@/lib/rate-limit");

const USER_ID = "user-1";
const TEST_ENV = {
  NODE_ENV: "test",
  AI_EXTRACTION_ENABLED: "true",
  GEMINI_API_KEY: "test-key",
  AI_MODEL: "test-model",
} as NodeJS.ProcessEnv;

function profileRecord() {
  return {
    userId: USER_ID,
    skills: ["React", "TypeScript"],
    interests: ["Frontend"],
    graduationYear: 2027,
    degree: "B.Tech CS",
    college: "Example",
    cgpa: 8.5,
    location: "Bengaluru",
    remotePreference: "ANY",
    careerGoals: "Frontend engineer",
    preferredCategories: ["INTERNSHIP"],
    resumeUrl: null,
    portfolioUrl: null,
  };
}

function opportunityRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: "opp-1",
    userId: USER_ID,
    title: "Frontend Engineering Intern",
    organization: "Acme Labs",
    category: "INTERNSHIP" as const,
    deadline: new Date("2026-12-20T18:29:00.000Z"),
    deadlineTimezone: "Asia/Kolkata",
    location: "Bengaluru",
    isRemote: false,
    stipendOrPrize: "INR 30,000 per month",
    eligibility: "Final-year students",
    requiredDocuments: ["Resume"],
    requiredSkills: ["React"],
    notes: null,
    sourceText: "Frontend internship at Acme Labs.",
    status: "DISCOVERED",
    applicationStage: "SAVED",
    aiFitSummary: null,
    aiFitSummaryCacheKey: null,
    aiFitSummaryModel: null,
    aiFitSummaryGeneratedAt: null,
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    ...overrides,
  };
}

function formData(opportunityId = "opp-1"): FormData {
  const data = new FormData();
  data.set("opportunityId", opportunityId);
  return data;
}

describe("generateFitSummaryAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAllRateLimits();
    mockRequireUserId.mockResolvedValue(USER_ID);
    mockFindProfile.mockResolvedValue(profileRecord());
    mockGenerateFitSummary.mockResolvedValue({
      ok: true,
      summary: "Your React skills match this frontend internship.",
      model: "test-model",
    });
    mockUpdateOpportunity.mockResolvedValue({});
  });

  it("returns the cached summary without calling the model", async () => {
    const profile = profileIntelligenceFromRecord(profileRecord());
    const opportunity = opportunityRecord();
    const key = computeFitSummaryCacheKey(profile!, opportunity);
    mockFindOpportunity.mockResolvedValue(
      opportunityRecord({
        aiFitSummary: "Cached fit note.",
        aiFitSummaryCacheKey: key,
        aiFitSummaryModel: "old-model",
        aiFitSummaryGeneratedAt: new Date("2026-12-02T00:00:00.000Z"),
      }),
    );

    const result = await generateFitSummaryAction({}, formData(), TEST_ENV);

    expect(result).toMatchObject({
      summary: "Cached fit note.",
      model: "old-model",
      cached: true,
    });
    expect(mockGenerateFitSummary).not.toHaveBeenCalled();
    expect(mockUpdateOpportunity).not.toHaveBeenCalled();
  });

  it("generates and caches a summary when the key is missing or stale", async () => {
    const profile = profileIntelligenceFromRecord(profileRecord());
    const opportunity = opportunityRecord({
      aiFitSummary: "Old summary",
      aiFitSummaryCacheKey: "stale-key",
    });
    mockFindOpportunity.mockResolvedValue(opportunity);

    const result = await generateFitSummaryAction({}, formData(), TEST_ENV);

    expect(result).toMatchObject({
      summary: "Your React skills match this frontend internship.",
      model: "test-model",
      cached: false,
    });
    expect(mockGenerateFitSummary).toHaveBeenCalledTimes(1);
    expect(mockUpdateOpportunity).toHaveBeenCalledWith({
      where: { id: "opp-1" },
      data: expect.objectContaining({
        aiFitSummary: "Your React skills match this frontend internship.",
        aiFitSummaryCacheKey: computeFitSummaryCacheKey(profile!, opportunity),
        aiFitSummaryModel: "test-model",
        aiFitSummaryGeneratedAt: expect.any(Date),
      }),
    });
  });

  it("rejects opportunities owned by another user", async () => {
    mockFindOpportunity.mockResolvedValue(
      opportunityRecord({ userId: "someone-else" }),
    );
    const result = await generateFitSummaryAction({}, formData(), TEST_ENV);
    expect(result.error).toBe("Opportunity not found.");
    expect(mockGenerateFitSummary).not.toHaveBeenCalled();
  });

  it("requires an empty-profile check and a configured AI", async () => {
    mockFindOpportunity.mockResolvedValue(opportunityRecord());
    mockFindProfile.mockResolvedValue(null);
    const empty = await generateFitSummaryAction({}, formData(), TEST_ENV);
    expect(empty.error).toMatch(/Add your profile/);
    expect(mockGenerateFitSummary).not.toHaveBeenCalled();

    mockFindProfile.mockResolvedValue(profileRecord());
    const off = await generateFitSummaryAction({}, formData(), {
      NODE_ENV: "test",
      AI_EXTRACTION_ENABLED: "false",
    } as NodeJS.ProcessEnv);
    expect(off.error).toMatch(/AI fit summaries are off/);
    expect(mockGenerateFitSummary).not.toHaveBeenCalled();
  });

  it("returns a clear error when the model fails", async () => {
    mockFindOpportunity.mockResolvedValue(opportunityRecord());
    mockGenerateFitSummary.mockResolvedValue({
      ok: false,
      reason: "timeout",
      message: "The model took too long to answer.",
      retried: false,
    });
    const result = await generateFitSummaryAction({}, formData(), TEST_ENV);
    expect(result.error).toBe("The model took too long to answer.");
    expect(mockUpdateOpportunity).not.toHaveBeenCalled();
  });

  it("asks the user to sign in and validates the id", async () => {
    mockRequireUserId.mockRejectedValue(new Error("UNAUTHENTICATED"));
    expect((await generateFitSummaryAction({}, formData(), TEST_ENV)).error).toBe(
      "Please sign in to continue.",
    );
    mockRequireUserId.mockResolvedValue(USER_ID);
    expect((await generateFitSummaryAction({}, formData(""), TEST_ENV)).error).toBe(
      "Invalid opportunity ID.",
    );
  });
});
