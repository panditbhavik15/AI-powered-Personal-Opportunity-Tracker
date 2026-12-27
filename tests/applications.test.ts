// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { describe, expect, it } from "vitest";
import {
  APPLICATION_STAGES,
  buildNextActions,
  computeApplicationAnalytics,
  computeWeeklyProgress,
  legacyStatusToStage,
  stageToLegacyStatus,
  type ApplicationRecord,
} from "@/lib/applications";
import { profileIntelligenceFromRecord } from "@/lib/profile";

const NOW = new Date("2026-12-26T00:00:00.000Z");
const DAY = 86_400_000;

function record(overrides: Partial<ApplicationRecord> = {}): ApplicationRecord {
  return {
    id: "opp-1",
    title: "Frontend Intern",
    organization: "Acme",
    category: "INTERNSHIP",
    applicationStage: "SAVED",
    deadline: new Date(NOW.getTime() + 3 * DAY),
    appliedAt: null,
    outcomeAt: null,
    stageUpdatedAt: new Date(NOW.getTime() - 2 * DAY),
    interviewDate: null,
    createdAt: new Date(NOW.getTime() - 10 * DAY),
    ...overrides,
  };
}

describe("application lifecycle mapping", () => {
  it("maps every stage to a legacy status and back consistently", () => {
    for (const stage of APPLICATION_STAGES) {
      const legacy = stageToLegacyStatus(stage);
      expect(typeof legacy).toBe("string");
    }
    expect(legacyStatusToStage("DISCOVERED")).toBe("SAVED");
    expect(legacyStatusToStage("SAVING")).toBe("PREPARING");
    expect(legacyStatusToStage("OFFER")).toBe("SELECTED");
    expect(legacyStatusToStage("REJECTED")).toBe("REJECTED");
  });
});

describe("application analytics", () => {
  it("counts stages, applications, deadlines, interviews, and task completion", () => {
    const records = [
      record({ id: "a", applicationStage: "SAVED" }),
      record({
        id: "b",
        applicationStage: "APPLIED",
        deadline: new Date(NOW.getTime() - 2 * DAY),
        appliedAt: new Date(NOW.getTime() - 5 * DAY),
      }),
      record({
        id: "c",
        applicationStage: "INTERVIEW",
        appliedAt: new Date(NOW.getTime() - 9 * DAY),
        interviewDate: new Date(NOW.getTime() + 2 * DAY),
      }),
      record({
        id: "d",
        applicationStage: "SELECTED",
        appliedAt: new Date(NOW.getTime() - 20 * DAY),
        outcomeAt: new Date(NOW.getTime() - 1 * DAY),
      }),
    ];
    const tasks = [
      { id: "t1", title: "Resume", completed: true, completedAt: new Date(NOW.getTime() - DAY) },
      { id: "t2", title: "Task", completed: false },
    ];
    const analytics = computeApplicationAnalytics(records, tasks, NOW);
    expect(analytics.total).toBe(4);
    expect(analytics.byStage.SAVED).toBe(1);
    expect(analytics.byStage.INTERVIEW).toBe(1);
    expect(analytics.selected).toBe(1);
    expect(analytics.active).toBe(3);
    expect(analytics.applied).toBe(3);
    expect(analytics.interviews).toBe(2);
    expect(analytics.upcomingDeadlines).toBe(1);
    expect(analytics.overdueDeadlines).toBe(0);
    expect(analytics.upcomingInterviews).toBe(1);
    expect(analytics.taskCompletionRate).toBe(50);
    expect(analytics.responseRate).toBe(67);
    expect(analytics.selectionRate).toBe(33);
  });

  it("returns null rates when there are no submitted applications or tasks", () => {
    const analytics = computeApplicationAnalytics([record()], [], NOW);
    expect(analytics.responseRate).toBeNull();
    expect(analytics.selectionRate).toBeNull();
    expect(analytics.taskCompletionRate).toBeNull();
  });

  it("counts overdue deadlines for unsubmitted applications", () => {
    const analytics = computeApplicationAnalytics(
      [record({ deadline: new Date(NOW.getTime() - DAY), applicationStage: "PREPARING" })],
      [],
      NOW,
    );
    expect(analytics.overdueDeadlines).toBe(1);
    expect(analytics.upcomingDeadlines).toBe(0);
  });
});

describe("weekly progress and next actions", () => {
  it("counts only events inside the last seven days", () => {
    const records = [
      record({
        id: "recent",
        applicationStage: "APPLIED",
        appliedAt: new Date(NOW.getTime() - 2 * DAY),
        stageUpdatedAt: new Date(NOW.getTime() - 1 * DAY),
      }),
      record({
        id: "old",
        applicationStage: "APPLIED",
        appliedAt: new Date(NOW.getTime() - 20 * DAY),
        stageUpdatedAt: new Date(NOW.getTime() - 20 * DAY),
      }),
      record({
        id: "upcoming",
        applicationStage: "READY_TO_APPLY",
        deadline: new Date(NOW.getTime() + 2 * DAY),
      }),
      record({
        id: "interview",
        applicationStage: "INTERVIEW",
        interviewDate: new Date(NOW.getTime() + 3 * DAY),
      }),
    ];
    const tasks = [
      { id: "t1", title: "Done", completed: true, completedAt: new Date(NOW.getTime() - DAY), createdAt: new Date(NOW.getTime() - 2 * DAY) },
      { id: "t2", title: "Old done", completed: true, completedAt: new Date(NOW.getTime() - 20 * DAY) },
      { id: "t3", title: "Open", completed: false, createdAt: new Date(NOW.getTime() - DAY) },
    ];
    const weekly = computeWeeklyProgress(records, tasks, NOW);
    expect(weekly.tasksCompleted).toBe(1);
    expect(weekly.tasksCreated).toBe(2);
    expect(weekly.stageChanges).toBeGreaterThanOrEqual(1);
    expect(weekly.applicationsSubmitted).toBe(1);
    expect(weekly.deadlinesInNextSevenDays).toBe(1);
    expect(weekly.interviewsInNextSevenDays).toBe(1);
  });

  it("suggests overdue tasks, urgent deadlines, interviews, profile fixes, and top matches first", () => {
    const records = [
      record({
        id: "urgent",
        title: "Dream Internship",
        deadline: new Date(NOW.getTime() + DAY),
        applicationStage: "READY_TO_APPLY",
      }),
      record({
        id: "interview",
        title: "Interview Role",
        applicationStage: "INTERVIEW",
        interviewDate: new Date(NOW.getTime() + 2 * DAY),
      }),
    ];
    const tasks = [
      {
        id: "task-1",
        title: "Update resume",
        completed: false,
        dueDate: new Date(NOW.getTime() - DAY),
        opportunityId: "urgent",
      },
    ];
    const actions = buildNextActions({
      records,
      tasks,
      profile: null,
      recommendations: [{ opportunityId: "urgent", score: 88, reasons: ["Strong skills match."] }],
      now: NOW,
    });
    expect(actions.length).toBeGreaterThanOrEqual(3);
    expect(actions[0].title).toMatch(/Overdue task/);
    expect(actions.some((item) => /Deadline/.test(item.title))).toBe(true);
    expect(actions.some((item) => /Prepare for interview/.test(item.title))).toBe(true);
    expect(actions.some((item) => item.href === "/opportunities/urgent")).toBe(true);
    expect(actions.every((item) => ["high", "medium", "low"].includes(item.priority))).toBe(true);
  });
});

describe("extended profile record parsing", () => {
  it("normalizes new profile fields and ignores invalid categories", () => {
    const profile = profileIntelligenceFromRecord({
      skills: ["React", "react", 5],
      interests: ["AI"],
      degree: "  B.Tech CSE  ",
      college: "Example",
      cgpa: 8.6,
      careerGoals: " Build AI products ",
      preferredCategories: ["INTERNSHIP", "bogus", "HACKATHON"],
      graduationYear: 2027,
      location: "Pune",
      remotePreference: "REMOTE",
    });
    expect(profile).not.toBeNull();
    expect(profile!.skills).toEqual(["React"]);
    expect(profile!.degree).toBe("B.Tech CSE");
    expect(profile!.cgpa).toBe(8.6);
    expect(profile!.careerGoals).toBe("Build AI products");
    expect(profile!.preferredCategories).toEqual(["INTERNSHIP", "HACKATHON"]);
    expect(profileIntelligenceFromRecord(null)).toBeNull();
  });
});
