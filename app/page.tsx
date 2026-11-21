"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";
import Link from "next/link";

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function check() {
      try {
        const { data } = await createClient().auth.getUser();
        if (!data.user) router.replace("/login");
        else setEmail(data.user.email ?? "");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }
    check();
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

  return (
    <main className="min-h-screen p-6 bg-gray-50">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      <p className="mt-2 text-gray-700">Logged in as {email}</p>
      <Link href="/subjects" className="mt-4 block text-blue-600">View subjects →</Link>
      <button
        onClick={signOut}
        className="mt-4 bg-gray-900 text-white rounded-lg px-4 py-2"
      >
        Sign out
      </button>
    </main>
  );
}