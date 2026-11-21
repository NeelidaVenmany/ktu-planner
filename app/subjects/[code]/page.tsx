"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

type Module = { id: number; number: number; title: string | null; topics: string[] };
type Subject = { id: number; code: string; name: string };

export default function SubjectPage() {
  const router = useRouter();
  const { code } = useParams<{ code: string }>();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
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
      if (e2) setError(e2.message);
      else setModules(m ?? []);
      setLoading(false);
    }
    load();
  }, [code, router]);

  if (loading) return <main className="p-6 text-gray-600">Loading...</main>;
  if (error) return <main className="p-6 text-red-600">Error: {error}</main>;
  if (!subject) return <main className="p-6">Subject not found.</main>;

  return (
    <main className="min-h-screen p-6 bg-gray-50">
      <Link href="/subjects" className="text-sm text-blue-600">← All subjects</Link>
      <p className="mt-2 text-xs text-gray-500">{subject.code}</p>
      <h1 className="text-2xl font-bold text-gray-900">{subject.name}</h1>

      <div className="mt-4 space-y-4">
        {modules.map((m) => (
          <section key={m.id} className="bg-white rounded-xl shadow p-4">
            <h2 className="font-semibold text-gray-900">
              Module {m.number}{m.title ? `: ${m.title}` : ""}
            </h2>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-gray-700">
              {m.topics.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}