export type ExamRow = {
  id: number;
  subject_id: number;
  exam_date: string; // "YYYY-MM-DD"
  session: string | null;
  type: string | null;
};

// Turns "2026-12-10" into a local date (avoids timezone shifts).
export function parseDateOnly(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Whole days from today to the exam. 0 = today, negative = already past.
export function daysUntil(examDate: string, now: Date = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const exam = parseDateOnly(examDate);
  return Math.round((exam.getTime() - today.getTime()) / 86400000);
}

export function countdownLabel(days: number): string {
  if (days < 0) return "Done";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `${days} days`;
}

export function countdownStyle(days: number): string {
  if (days < 0) return "bg-gray-100 text-gray-500";
  if (days <= 7) return "bg-red-100 text-red-700";
  if (days <= 21) return "bg-yellow-100 text-yellow-800";
  return "bg-green-100 text-green-700";
}

export function formatExamDate(s: string): string {
  return parseDateOnly(s).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const TYPE_NAMES: Record<string, string> = {
  series1: "Series Test 1",
  series2: "Series Test 2",
  university: "End Semester",
};

export function examLabel(e: ExamRow): string {
  const name = e.type ? TYPE_NAMES[e.type] ?? e.type : "Exam";
  return `${name}${e.session ? ` · ${e.session}` : ""}`;
}

// The soonest upcoming (or today) exam for each subject.
export function nextExamBySubject(
  exams: ExamRow[],
  now: Date = new Date()
): Map<number, ExamRow> {
  const map = new Map<number, ExamRow>();
  for (const e of exams) {
    const d = daysUntil(e.exam_date, now);
    if (d < 0) continue;
    const prev = map.get(e.subject_id);
    if (!prev || e.exam_date < prev.exam_date) map.set(e.subject_id, e);
  }
  return map;
}