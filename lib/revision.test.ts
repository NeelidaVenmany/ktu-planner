import { describe, it, expect } from "vitest";
import {
  computeSuggestions,
  normalizeCredits,
  normalizeWeightage,
  scoreTopic,
  stalenessScore,
  urgencyScore,
  weaknessScore,
  type RevisionModule,
} from "./revision";
import type { ExamRow } from "./exams";
import type { ProgressRow } from "./progress";

// Fixed "today": 23 Nov 2026, noon.
const NOW = new Date(2026, 10, 23, 12, 0, 0);

function exam(id: number, subjectId: number, date: string): ExamRow {
  return { id, subject_id: subjectId, exam_date: date, session: "AN", type: "university" };
}

function studied(moduleId: number, topic: string, when: Date): ProgressRow {
  return {
    module_id: moduleId,
    topic,
    minutes_spent: 30,
    studied_at: when.toISOString(),
  };
}

describe("urgencyScore", () => {
  it("is 1 when the exam is today or tomorrow", () => {
    expect(urgencyScore(0)).toBe(1);
    expect(urgencyScore(1)).toBe(1);
  });
  it("falls as the exam gets further away", () => {
    expect(urgencyScore(4)).toBeCloseTo(0.25);
    expect(urgencyScore(10)).toBeCloseTo(0.1);
  });
  it("never goes above 1, even for past dates", () => {
    expect(urgencyScore(-5)).toBe(1);
  });
});

describe("weaknessScore", () => {
  it("is highest for few revisions and 0 once the target is reached", () => {
    expect(weaknessScore(0)).toBe(1);
    expect(weaknessScore(1)).toBeCloseTo(2 / 3);
    expect(weaknessScore(2)).toBeCloseTo(1 / 3);
    expect(weaknessScore(3)).toBe(0);
    expect(weaknessScore(7)).toBe(0);
  });
});

describe("stalenessScore", () => {
  it("is 0 for today, 0.5 at 7 days, 1 at 14+ days", () => {
    expect(stalenessScore(0)).toBe(0);
    expect(stalenessScore(7)).toBe(0.5);
    expect(stalenessScore(14)).toBe(1);
    expect(stalenessScore(60)).toBe(1);
  });
  it("is 0 for negative values", () => {
    expect(stalenessScore(-3)).toBe(0);
  });
});

describe("normalizeWeightage", () => {
  it("scales against the maximum", () => {
    expect(normalizeWeightage(5, 10)).toBe(0.5);
    expect(normalizeWeightage(10, 10)).toBe(1);
  });
  it("returns 0 for null or when max is 0", () => {
    expect(normalizeWeightage(null, 10)).toBe(0);
    expect(normalizeWeightage(5, 0)).toBe(0);
  });
});

describe("normalizeCredits", () => {
  it("scales against the maximum credits", () => {
    expect(normalizeCredits(4, 4)).toBe(1);
    expect(normalizeCredits(2, 4)).toBe(0.5);
  });
  it("returns 0 for missing credits or max 0", () => {
    expect(normalizeCredits(null, 4)).toBe(0);
    expect(normalizeCredits(undefined, 4)).toBe(0);
    expect(normalizeCredits(2, 0)).toBe(0);
  });
});

describe("scoreTopic", () => {
  it("scores an untouched topic: 3*urgency + 2 untouched", () => {
    const s = scoreTopic({
      daysToExam: 1,
      revisions: 0,
      daysSinceStudied: null,
      weightage: 0,
    });
    expect(s).toBeCloseTo(5);
  });

  it("scores a barely revised, stale topic with the full formula", () => {
    // 3*0.25 + 2*(2/3) + 1.5*1 + 0 + 0.5 = 4.0833
    const s = scoreTopic({
      daysToExam: 4,
      revisions: 1,
      daysSinceStudied: 14,
      weightage: 0.5,
    });
    expect(s).toBeCloseTo(4.0833, 3);
  });

  it("scores a well revised, fresh topic low", () => {
    const s = scoreTopic({
      daysToExam: 10,
      revisions: 3,
      daysSinceStudied: 0,
      weightage: 0,
    });
    expect(s).toBeCloseTo(0.3);
  });

  it("adds 1 * credits to the score", () => {
    const base = scoreTopic({
      daysToExam: 1,
      revisions: 0,
      daysSinceStudied: null,
      weightage: 0,
    });
    const withCredits = scoreTopic({
      daysToExam: 1,
      revisions: 0,
      daysSinceStudied: null,
      weightage: 0,
      credits: 0.5,
    });
    expect(withCredits - base).toBeCloseTo(0.5);
  });
});

describe("computeSuggestions", () => {
  const modules: RevisionModule[] = [
    { id: 1, subject_id: 1, number: 1, topics: ["A", "B"], weightage: 10 },
    { id: 2, subject_id: 2, number: 1, topics: ["C"], weightage: 10 },
    { id: 3, subject_id: 3, number: 1, topics: ["D"], weightage: 10 }, // no exam
  ];
  const exams = [exam(1, 1, "2026-11-24"), exam(2, 2, "2026-11-30")];

  it("puts an untouched topic above a well revised one", () => {
    const today = new Date(2026, 10, 23, 9, 0, 0);
    const progress = [
      studied(1, "B", today),
      studied(1, "B", today),
      studied(1, "B", today),
    ];
    const result = computeSuggestions(modules, progress, exams, NOW);
    const a = result.findIndex((s) => s.topic === "A");
    const b = result.findIndex((s) => s.topic === "B");
    expect(a).toBeLessThan(b);
  });

  it("ranks the sooner exam first when everything is untouched", () => {
    const result = computeSuggestions(modules, [], exams, NOW);
    expect(result[0].subjectId).toBe(1);
  });

  it("skips subjects with no exam", () => {
    const result = computeSuggestions(modules, [], exams, NOW);
    expect(result.some((s) => s.subjectId === 3)).toBe(false);
  });

  it("skips exams that are already over", () => {
    const past = [exam(1, 1, "2026-11-20")];
    const result = computeSuggestions(modules, [], past, NOW);
    expect(result).toHaveLength(0);
  });

  it("skips a subject whose exam finished earlier today", () => {
    const evening = new Date(2026, 10, 24, 17, 0, 0);
    const result = computeSuggestions(modules, [], exams, evening);
    expect(result.some((s) => s.subjectId === 1)).toBe(false);
    expect(result.some((s) => s.subjectId === 2)).toBe(true);
  });

  it("counts every logged entry as one revision", () => {
    const progress = [
      studied(1, "A", new Date(2026, 10, 10, 9, 0, 0)),
      studied(1, "A", new Date(2026, 10, 22, 9, 0, 0)),
    ];
    const result = computeSuggestions(modules, progress, exams, NOW);
    const a = result.find((s) => s.topic === "A");
    expect(a?.revisions).toBe(2);
  });

  it("returns every topic of subjects that have an upcoming exam", () => {
    const result = computeSuggestions(modules, [], exams, NOW);
    expect(result).toHaveLength(3);
  });

  it("ranks a 4-credit subject above a 2-credit one when all else is equal", () => {
    const mods: RevisionModule[] = [
      { id: 1, subject_id: 1, number: 1, topics: ["A"], weightage: 10, credits: 2 },
      { id: 2, subject_id: 2, number: 1, topics: ["B"], weightage: 10, credits: 4 },
    ];
    const sameDay = [exam(1, 1, "2026-11-30"), exam(2, 2, "2026-11-30")];
    const result = computeSuggestions(mods, [], sameDay, NOW);
    expect(result[0].subjectId).toBe(2);
  });
});