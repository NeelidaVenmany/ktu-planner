"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase";
import { latestByTopic, percent, topicKey, type ProgressRow } from "@/lib/progress";
import {
  countdownLabel,
  countdownStyle,
  daysUntil,
  examLabel,
  formatExamDate,
  nextExamBySubject,
  type ExamRow,
} from "@/lib/exams";
import { computeSuggestions, type RevisionModule } from "@/lib/revision";

type Subject = { id: number; code: string; name: string; credits: number | null };
type RawModule = {
  id: number;
  subject_id: number;
  number: number;
  topics: string[];
  weightage: number | string | null;
};

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [modules, setModules] = useState<RevisionModule[]>([]);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (!data.user) {
          router.replace("/login");
          return;
        }

        const { data: s, error: e1 } = await supabase
          .from("subjects")
          .select("id, code, name, credits")
          .eq("scheme", "2024")
          .order("code");
        if (e1) throw new Error(e1.message);

        const { data: m, error: e2 } = await supabase
          .from("modules")
          .select("id, subject_id, number, topics, weightage");
        if (e2) throw new Error(e2.message);

        const { data: p, error: e3 } = await supabase
          .from("progress")
          .select("module_id, topic, confidence, minutes_spent, studied_at");
        if (e3) throw new Error(e3.message);

        const { data: x, error: e4 } = await supabase
          .from("exams")
          .select("id, subject_id, exam_date, session, type")
          .order("exam_date");
        if (e4) throw new Error(e4.message);

        const subs = (s ?? []) as Subject[];
        setSubjects(subs);
        setModules(
          ((m ?? []) as RawModule[]).map((r) => ({
            id: r.id,
            subject_id: r.subject_id,
            number: r.number,
            topics: r.topics,
            weightage: r.weightage === null ? null : Number(r.weightage),
            credits: subs.find((x) => x.id === r.subject_id)?.credits ?? null,
          }))
        );
        setProgress((p ?? []) as ProgressRow[]);
        setExams((x ?? []) as ExamRow[]);
        setEmail(data.user.email ?? "");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }
    load();
  }, [router]);

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
  }

  if (error) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-bold text-red-600">Something went wrong</h1>
        <p className="mt-2 text-gray-800">{error}</p>
      </main>
    );
  }

  if (email === null) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  // ----- study stats -----
  const latest = latestByTopic(progress);
  const totalTopics = modules.reduce((n, m) => n + m.topics.length, 0);
  const coveredTopics = modules.reduce(
    (n, m) => n + m.topics.filter((t) => latest.has(topicKey(m.id, t))).length,
    0
  );
  const totalMinutes = progress.reduce((n, r) => n + r.minutes_spent, 0);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weekMinutes = progress
    .filter((r) => Date.parse(r.studied_at) >= weekAgo)
    .reduce((n, r) => n + r.minutes_spent, 0);
  const latestRows = Array.from(latest.values());
  const avgConfidence =
    latestRows.length === 0
      ? null
      : latestRows.reduce((n, r) => n + r.confidence, 0) / latestRows.length;

  // ----- exams -----
  const now = new Date();
  const nextBySubject = nextExamBySubject(exams, now);
  const upcoming: ExamRow[] = Array.from(nextBySubject.values()).sort(
    (a: ExamRow, b: ExamRow) => a.exam_date.localeCompare(b.exam_date)
  );
  const nextExam = upcoming[0];
  const nextSubject = nextExam
    ? subjects.find((s) => s.id === nextExam.subject_id)
    : undefined;

  // ----- revision suggestions -----
  const suggestions = computeSuggestions(modules, progress, exams, now).slice(0, 5);

  const stats = [
    {
      label: "Next exam",
      value: nextExam
        ? `${countdownLabel(daysUntil(nextExam.exam_date, now))}${
            nextSubject ? ` · ${nextSubject.code}` : ""
          }`
        : "-",
    },
    { label: "Study time", value: `${Math.round((totalMinutes / 60) * 10) / 10} h` },
    { label: "Last 7 days", value: `${Math.round((weekMinutes / 60) * 10) / 10} h` },
    { label: "Sessions", value: String(progress.length) },
    {
      label: "Topics covered",
      value: `${coveredTopics}/${totalTopics} (${percent(coveredTopics, totalTopics)}%)`,
    },
    {
      label: "Avg confidence",
      value: avgConfidence === null ? "-" : `${avgConfidence.toFixed(1)}/5`,
    },
  ];

  return (
    <main className="min-h-screen p-6 bg-gray-50">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      <p className="mt-1 text-sm text-gray-600">Logged in as {email}</p>

      <Link
        href="/log"
        className="mt-4 inline-block bg-blue-600 text-white rounded-lg px-4 py-2"
      >
        + Log study session
      </Link>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-xl shadow p-3">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="mt-1 text-lg font-semibold text-gray-900">{s.value}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-6 font-semibold text-gray-900">Study next</h2>
      <div className="mt-2 space-y-2">
        {suggestions.length === 0 && (
          <p className="text-sm text-gray-500">
            Nothing to suggest yet. Suggestions appear once a subject has an upcoming exam.
          </p>
        )}
        {suggestions.map((s) => {
          const sub = subjects.find((x) => x.id === s.subjectId);
          return (
            <Link
              key={`${s.moduleId}::${s.topic}`}
              href={`/log?module=${s.moduleId}&topic=${encodeURIComponent(s.topic)}`}
              className="block bg-white rounded-xl shadow p-3"
            >
              <p className="text-xs text-gray-500">
                {sub ? sub.code : "Subject"} · Module {s.moduleNumber}
              </p>
              <p className="mt-1 text-sm text-gray-900">{s.topic}</p>
              {s.reasons.length > 0 && (
                <p className="mt-1 text-xs text-gray-500">{s.reasons.join(" · ")}</p>
              )}
            </Link>
          );
        })}
      </div>

      <h2 className="mt-6 font-semibold text-gray-900">Upcoming exams</h2>
      <div className="mt-2 space-y-2">
        {upcoming.length === 0 && (
          <p className="text-sm text-gray-500">No upcoming exams added yet.</p>
        )}
        {upcoming.map((e: ExamRow) => {
          const sub = subjects.find((s) => s.id === e.subject_id);
          const d = daysUntil(e.exam_date, now);
          return (
            <Link
              key={e.id}
              href={sub ? `/subjects/${sub.code}` : "/subjects"}
              className="flex items-center justify-between gap-3 bg-white rounded-xl shadow p-3"
            >
              <div>
                <p className="text-sm text-gray-900">
                  {sub ? `${sub.code} - ${sub.name}` : "Subject"}
                </p>
                <p className="text-xs text-gray-500">
                  {formatExamDate(e.exam_date)} · {examLabel(e)}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${countdownStyle(d)}`}
              >
                {countdownLabel(d)}
              </span>
            </Link>
          );
        })}
      </div>

      <h2 className="mt-6 font-semibold text-gray-900">Coverage by subject</h2>
      <div className="mt-2 space-y-3">
        {subjects.map((s) => {
          const subMods = modules.filter((m) => m.subject_id === s.id);
          const total = subMods.reduce((n, m) => n + m.topics.length, 0);
          const covered = subMods.reduce(
            (n, m) => n + m.topics.filter((t) => latest.has(topicKey(m.id, t))).length,
            0
          );
          const pct = percent(covered, total);
          return (
            <Link
              key={s.id}
              href={`/subjects/${s.code}`}
              className="block bg-white rounded-xl shadow p-3"
            >
              <div className="flex justify-between text-sm">
                <span className="text-gray-900">{s.code} - {s.name}</span>
                <span className="text-gray-500">{pct}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-gray-200">
                <div className="h-2 rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-6 flex gap-4 items-center">
        <Link href="/subjects" className="text-blue-600">View subjects →</Link>
        <button
          onClick={signOut}
          className="bg-gray-900 text-white rounded-lg px-4 py-2"
        >
          Sign out
        </button>
      </div>
    </main>
  );
}