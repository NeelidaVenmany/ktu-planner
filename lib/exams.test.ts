import { describe, it, expect } from "vitest";
import { isExamOver, nextExamBySubject, type ExamRow } from "./exams";

function exam(id: number, subjectId: number, date: string, session: string | null): ExamRow {
  return { id, subject_id: subjectId, exam_date: date, session, type: "university" };
}

describe("isExamOver", () => {
  const an = exam(1, 1, "2026-11-24", "AN");
  const fn = exam(2, 1, "2026-11-24", "FN");

  it("is false before the day of the exam", () => {
    expect(isExamOver(an, new Date(2026, 10, 23, 20, 0))).toBe(false);
  });
  it("is false during the day, before an AN exam ends", () => {
    expect(isExamOver(an, new Date(2026, 10, 24, 12, 0))).toBe(false);
  });
  it("is true after an AN exam ends (4:30 pm)", () => {
    expect(isExamOver(an, new Date(2026, 10, 24, 17, 0))).toBe(true);
  });
  it("is true after an FN exam ends (12:30 pm)", () => {
    expect(isExamOver(fn, new Date(2026, 10, 24, 13, 0))).toBe(true);
  });
  it("is true for earlier days", () => {
    expect(isExamOver(an, new Date(2026, 10, 25, 8, 0))).toBe(true);
  });
  it("stays false all day when the session is unknown", () => {
    expect(isExamOver(exam(3, 1, "2026-11-24", null), new Date(2026, 10, 24, 22, 0))).toBe(false);
  });
});

describe("nextExamBySubject", () => {
  it("moves on to the next exam once the first is over", () => {
    const exams = [
      exam(1, 1, "2026-11-24", "AN"),
      exam(2, 1, "2026-12-01", "AN"),
    ];
    const before = nextExamBySubject(exams, new Date(2026, 10, 24, 10, 0));
    const after = nextExamBySubject(exams, new Date(2026, 10, 24, 17, 0));
    expect(before.get(1)?.id).toBe(1);
    expect(after.get(1)?.id).toBe(2);
  });
});