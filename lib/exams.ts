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

// Minutes after midnight when each session ends (12:30 pm and 4:30 pm).
const SESSION_END: Record<string, number> = {
  FN: 12 * 60 + 30,
  AN: 16 * 60 + 30,
};

// True once the exam's session has finished.
export function isExamOver(e: ExamRow, now: Date = new Date()): boolean {
  const days = daysUntil(e.exam_date, now);
  if (days < 0) return true;
  if (days > 0) return false;
  const end = e.session ? SESSION_END[e.session.toUpperCase()] : undefined;
  if (end === undefined) return false; // unknown session: keep it all day
  return now.getHours() * 60 + now.getMinutes() >= end;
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

// The soonest exam that has not finished yet, for each subject.
export function nextExamBySubject(
  exams: ExamRow[],
  now: Date = new Date()
): Map<number, ExamRow> {
  const map = new Map<number, ExamRow>();
  for (const e of exams) {
    if (isExamOver(e, now)) continue;
    const prev = map.get(e.subject_id);
    if (!prev || e.exam_date < prev.exam_date) map.set(e.subject_id, e);
  }
  return map;
}