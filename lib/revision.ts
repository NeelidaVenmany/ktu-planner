import { daysUntil, nextExamBySubject, type ExamRow } from "./exams";
import { latestByTopic, topicKey, type ProgressRow } from "./progress";

export type RevisionModule = {
  id: number;
  subject_id: number;
  number: number;
  topics: string[];
  weightage: number | null;
  credits?: number | null;
};

export type Suggestion = {
  subjectId: number;
  moduleId: number;
  moduleNumber: number;
  topic: string;
  score: number;
  daysToExam: number;
  confidence: number | null; // null = never studied
  reasons: string[];
};

export const WEIGHTS = {
  urgency: 3,
  weakness: 2,
  staleness: 1.5,
  untouched: 2,
  credits: 1,
};

// 1 / max(daysToExam, 1): closer exam = higher score, capped at 1.
export function urgencyScore(daysToExam: number): number {
  return 1 / Math.max(daysToExam, 1);
}

// (5 - confidence) / 4: confidence 1 -> 1, confidence 5 -> 0.
export function weaknessScore(confidence: number): number {
  return (5 - confidence) / 4;
}

// min(daysSince / 14, 1): not studied for 14+ days = 1.
export function stalenessScore(daysSince: number): number {
  return Math.min(Math.max(daysSince, 0) / 14, 1);
}

// Scales weightage to 0-1 using the largest weightage in the data.
export function normalizeWeightage(w: number | null, max: number): number {
  if (w === null || !Number.isFinite(w) || max <= 0) return 0;
  return Math.min(Math.max(w / max, 0), 1);
}

// Scales credits to 0-1 using the largest credits in the data (4 -> 1, 2 -> 0.5).
export function normalizeCredits(c: number | null | undefined, max: number): number {
  if (c === null || c === undefined || !Number.isFinite(c) || max <= 0) return 0;
  return Math.min(Math.max(c / max, 0), 1);
}

export function scoreTopic(input: {
  daysToExam: number;
  confidence: number | null;
  daysSinceStudied: number | null;
  weightage: number; // already 0-1
  credits?: number; // already 0-1, optional
}): number {
  const untouched = input.confidence === null || input.daysSinceStudied === null;
  const urgency = urgencyScore(input.daysToExam);
  const weakness = untouched ? 0 : weaknessScore(input.confidence as number);
  const staleness = untouched ? 0 : stalenessScore(input.daysSinceStudied as number);

  return (
    WEIGHTS.urgency * urgency +
    WEIGHTS.weakness * weakness +
    WEIGHTS.staleness * staleness +
    WEIGHTS.untouched * (untouched ? 1 : 0) +
    input.weightage +
    WEIGHTS.credits * (input.credits ?? 0)
  );
}

// Ranks every topic of every subject that has an upcoming exam.
export function computeSuggestions(
  modules: RevisionModule[],
  progress: ProgressRow[],
  exams: ExamRow[],
  now: Date = new Date()
): Suggestion[] {
  const nextExam = nextExamBySubject(exams, now);
  const latest = latestByTopic(progress);
  const maxWeightage = modules.reduce(
    (max, m) => (m.weightage !== null && m.weightage > max ? m.weightage : max),
    0
  );
  const maxCredits = modules.reduce(
    (max, m) => (m.credits != null && m.credits > max ? m.credits : max),
    0
  );

  const out: Suggestion[] = [];
  for (const m of modules) {
    const exam = nextExam.get(m.subject_id);
    if (!exam) continue; // no upcoming exam for this subject
    const days = daysUntil(exam.exam_date, now);
    const w = normalizeWeightage(m.weightage, maxWeightage);
    const c = normalizeCredits(m.credits, maxCredits);

    for (const topic of m.topics) {
      const row = latest.get(topicKey(m.id, topic));
      const confidence = row ? row.confidence : null;
      const daysSince = row
        ? (now.getTime() - Date.parse(row.studied_at)) / 86400000
        : null;

      const reasons: string[] = [];
      if (days <= 7) reasons.push(days <= 1 ? "Exam very soon" : `Exam in ${days} days`);
      if (confidence === null) reasons.push("Not studied yet");
      else {
        if (confidence <= 2) reasons.push(`Low confidence (${confidence}/5)`);
        if (daysSince !== null && daysSince >= 7) {
          reasons.push(`Last studied ${Math.floor(daysSince)} days ago`);
        }
      }
      if (m.credits != null && m.credits >= 4) reasons.push(`${m.credits} credits`);

      out.push({
        subjectId: m.subject_id,
        moduleId: m.id,
        moduleNumber: m.number,
        topic,
        score: scoreTopic({
          daysToExam: days,
          confidence,
          daysSinceStudied: daysSince,
          weightage: w,
          credits: c,
        }),
        daysToExam: days,
        confidence,
        reasons,
      });
    }
  }

  return out.sort(
    (a, b) =>
      b.score - a.score ||
      a.daysToExam - b.daysToExam ||
      a.moduleNumber - b.moduleNumber
  );
}