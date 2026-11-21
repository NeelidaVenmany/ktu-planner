"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

type Subject = { id: number; code: string; name: string; semester: number };

export default function SubjectsPage() {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        router.replace("/login");
        return;
      }
      const { data, error } = await supabase
        .from("subjects")
        .select("id, code, name, semester")
        .eq("scheme", "2024")
        .order("code");
      if (error) setError(error.message);
      else setSubjects(data ?? []);
    }
    load();
  }, [router]);

  if (error) {
    return <main className="p-6 text-red-600">Error: {error}</main>;
  }
  if (subjects === null) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  return (
    <main className="min-h-screen p-6 bg-gray-50">
      <Link href="/" className="text-sm text-blue-600">← Dashboard</Link>
      <h1 className="mt-2 text-2xl font-bold text-gray-900">S3 CSE Subjects</h1>

      {subjects.length === 0 ? (
        <p className="mt-4 text-gray-600">
          No subjects found. Run the seed SQL in Supabase first.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {subjects.map((s) => (
            <li key={s.id}>
              <Link
                href={`/subjects/${s.code}`}
                className="block bg-white rounded-xl shadow p-4"
              >
                <p className="text-xs text-gray-500">{s.code}</p>
                <p className="font-medium text-gray-900">{s.name}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}