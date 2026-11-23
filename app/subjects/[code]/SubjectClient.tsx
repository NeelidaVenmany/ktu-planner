"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import {
  confidenceStyle,
  latestByTopic,
  percent,
  topicKey,
  type ProgressRow,
} from "@/lib/progress";
import {
  countdownLabel,
  countdownStyle,
  daysUntil,
  examLabel,
  formatExamDate,
  nextExamBySubject,
  type ExamRow,
} from "@/lib/exams";

type Module = { id: number; number: number; title: string | null; topics: string[] };
type Subject = { id: number; code: string; name: string };

export default function SubjectPage() {
  const router = useRouter();
  const { code } = useParams<{ code: string }>();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        router.replace("/login");
        return;
      }
      const { data: s, error: e1 } = await supabase
        .from("subjects")
        .select("id, code, name")
        .eq("code", code)
        .eq("scheme", "2024")
        .maybeSingle();
      if (e1) { setError(e1.message); setLoading(false); return; }
      if (!s) { setLoading(false); return; }
      setSubject(s);

      const { data: m, error: e2 } = await supabase
        .from("modules")
        .select("id, number, title, topics")
        .eq("subject_id", s.id)
        .order("number");
      if (e2) { setError(e2.message); setLoading(false); return; }
      const mods = (m ?? []) as Module[];
      setModules(mods);

      if (mods.length > 0) {
        const { data: p, error: e3 } = await supabase
          .from("progress")
          .select("module_id, topic, confidence, minutes_spent, studied_at")
          .in("module_id", mods.map((x) => x.id));
        if (e3) { setError(e3.message); setLoading(false); return; }
        setProgress((p ?? []) as ProgressRow[]);
      }

      const { data: x, error: e4 } = await supabase
        .from("exams")
        .select("id, subject_id, exam_date, session, type")
        .eq("subject_id", s.id)
        .order("exam_date");
      if (e4) { setError(e4.message); setLoading(false); return; }
      setExams((x ?? []) as ExamRow[]);

      setLoading(false);
    }
    load();
  }, [code, router]);

  if (loading) return <main className="p-6 text-gray-600">Loading...</main>;
  if (error) return <main className="p-6 text-red-600">Error: {error}</main>;
  if (!subject) return <main className="p-6">Subject not found.</main>;

  const latest = latestByTopic(progress);
  const totalTopics = modules.reduce((n, m) => n + m.topics.length, 0);
  const coveredTopics = modules.reduce(
    (n, m) => n + m.topics.filter((t) => latest.has(topicKey(m.id, t))).length,
    0
  );
  const overall = percent(coveredTopics, totalTopics);

  const now = new Date();
  const nextExam = nextExamBySubject(exams, now).get(subject.id);
  const examDays = nextExam ? daysUntil(nextExam.exam_date, now) : null;

  return (
    <main className="min-h-screen p-6 bg-gray-50">
      <Link href="/subjects" className="text-sm text-blue-600">← All subjects</Link>
      <p className="mt-2 text-xs text-gray-500">{subject.code}</p>
      <h1 className="text-2xl font-bold text-gray-900">{subject.name}</h1>

      {nextExam && examDays !== null && (
        <div className="mt-3 flex items-center justify-between bg-white rounded-xl shadow p-4">
          <div>
            <p className="text-sm font-medium text-gray-900">
              {formatExamDate(nextExam.exam_date)}
            </p>
            <p className="text-xs text-gray-500">{examLabel(nextExam)}</p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-medium ${countdownStyle(examDays)}`}
          >
            {countdownLabel(examDays)}
          </span>
        </div>
      )}

      <div className="mt-3 bg-white rounded-xl shadow p-4">
        <p className="text-sm text-gray-700">
          Coverage: {coveredTopics} of {totalTopics} topics ({overall}%)
        </p>
        <div className="mt-2 h-2 rounded-full bg-gray-200">
          <div
            className="h-2 rounded-full bg-blue-600"
            style={{ width: `${overall}%` }}
          />
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {modules.map((m) => {
          const covered = m.topics.filter((t) => latest.has(topicKey(m.id, t))).length;
          return (
            <section key={m.id} className="bg-white rounded-xl shadow p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">
                  Module {m.number}{m.title ? `: ${m.title}` : ""}
                </h2>
                <span className="text-xs text-gray-500">
                  {covered}/{m.topics.length} covered
                </span>
              </div>
              <ul className="mt-2 space-y-2 text-sm text-gray-700">
                {m.topics.map((t, i) => {
                  const row = latest.get(topicKey(m.id, t));
                  return (
                    <li key={i} className="flex items-start justify-between gap-3">
                      <span>{t}</span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${confidenceStyle(
                            row?.confidence
                          )}`}
                        >
                          {row ? `${row.confidence}/5` : "new"}
                        </span>
                        <Link
                          href={`/log?module=${m.id}&topic=${encodeURIComponent(t)}`}
                          className="text-xs text-blue-600"
                        >
                          Log
                        </Link>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}