"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase";

type Subject = { id: number; code: string; name: string };
type Module = {
  id: number;
  subject_id: number;
  number: number;
  title: string | null;
  topics: string[];
};

export default function LogClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const moduleParam = searchParams.get("module");
  const topicParam = searchParams.get("topic");

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [modules, setModules] = useState<Module[]>([]);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [moduleId, setModuleId] = useState<number | null>(null);
  const [topic, setTopic] = useState("");
  const [minutes, setMinutes] = useState(30);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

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
        .eq("scheme", "2024")
        .order("code");
      if (e1) { setError(e1.message); setLoading(false); return; }

      const { data: m, error: e2 } = await supabase
        .from("modules")
        .select("id, subject_id, number, title, topics")
        .order("number");
      if (e2) { setError(e2.message); setLoading(false); return; }

      const subs = (s ?? []) as Subject[];
      const mods = (m ?? []) as Module[];
      setSubjects(subs);
      setModules(mods);

      // Prefill from the URL (?module=ID&topic=...) or default to the first subject.
      const wanted = moduleParam
        ? mods.find((x) => x.id === Number(moduleParam))
        : undefined;
      if (wanted) {
        setSubjectId(wanted.subject_id);
        setModuleId(wanted.id);
        setTopic(
          topicParam && wanted.topics.includes(topicParam)
            ? topicParam
            : wanted.topics[0] ?? ""
        );
      } else if (subs.length > 0) {
        const firstMod = mods.find((x) => x.subject_id === subs[0].id);
        setSubjectId(subs[0].id);
        setModuleId(firstMod?.id ?? null);
        setTopic(firstMod?.topics[0] ?? "");
      }
      setLoading(false);
    }
    load();
  }, [router, moduleParam, topicParam]);

  const subjectModules = modules.filter((x) => x.subject_id === subjectId);
  const currentModule = modules.find((x) => x.id === moduleId);
  const currentSubject = subjects.find((x) => x.id === subjectId);
  const topics = currentModule?.topics ?? [];

  function onSubjectChange(id: number) {
    setSaved(false);
    setSubjectId(id);
    const first = modules.find((x) => x.subject_id === id);
    setModuleId(first?.id ?? null);
    setTopic(first?.topics[0] ?? "");
  }

  function onModuleChange(id: number) {
    setSaved(false);
    setModuleId(id);
    const mod = modules.find((x) => x.id === id);
    setTopic(mod?.topics[0] ?? "");
  }

  async function onSave() {
    setError("");
    setSaved(false);
    if (moduleId === null || !topic) {
      setError("Please choose a subject, module and topic.");
      return;
    }
    if (!Number.isInteger(minutes) || minutes <= 0) {
      setError("Minutes must be a whole number greater than 0.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error: insertError } = await supabase.from("progress").insert({
      module_id: moduleId,
      topic,
      minutes_spent: minutes,
      studied_at: new Date().toISOString(),
    });
    setSaving(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setSaved(true);
  }

  if (loading) return <main className="p-6 text-gray-600">Loading...</main>;

  return (
    <main className="min-h-screen p-6 bg-gray-50">
      <Link href="/" className="text-sm text-blue-600">← Dashboard</Link>
      <h1 className="mt-2 text-2xl font-bold text-gray-900">Log a study session</h1>

      <div className="mt-4 max-w-md space-y-4 bg-white rounded-xl shadow p-4">
        <label className="block text-sm text-gray-700">
          Subject
          <select
            className="mt-1 w-full border rounded-lg p-2 text-gray-900"
            value={subjectId ?? ""}
            onChange={(e) => onSubjectChange(Number(e.target.value))}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} - {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm text-gray-700">
          Module
          <select
            className="mt-1 w-full border rounded-lg p-2 text-gray-900"
            value={moduleId ?? ""}
            onChange={(e) => onModuleChange(Number(e.target.value))}
          >
            {subjectModules.map((m) => (
              <option key={m.id} value={m.id}>
                Module {m.number}{m.title ? `: ${m.title}` : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm text-gray-700">
          Topic
          <select
            className="mt-1 w-full border rounded-lg p-2 text-gray-900"
            value={topic}
            onChange={(e) => { setSaved(false); setTopic(e.target.value); }}
          >
            {topics.map((t, i) => (
              <option key={i} value={t}>{t}</option>
            ))}
          </select>
        </label>

        <label className="block text-sm text-gray-700">
          Minutes spent
          <input
            type="number"
            min={1}
            className="mt-1 w-full border rounded-lg p-2 text-gray-900"
            value={Number.isNaN(minutes) ? "" : minutes}
            onChange={(e) => setMinutes(e.target.valueAsNumber)}
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="w-full bg-gray-900 text-white rounded-lg px-4 py-2 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save session"}
        </button>

        {saved && (
          <div className="rounded-lg bg-green-50 p-3">
            <p className="text-sm font-medium text-green-700">Saved!</p>
            <div className="mt-2 flex gap-2">
              {currentSubject && (
                <Link
                  href={`/subjects/${currentSubject.code}`}
                  className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-center text-sm text-white"
                >
                  Back to {currentSubject.code}
                </Link>
              )}
              <Link
                href="/"
                className="flex-1 rounded-lg border bg-white px-3 py-2 text-center text-sm text-gray-900"
              >
                Dashboard
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}