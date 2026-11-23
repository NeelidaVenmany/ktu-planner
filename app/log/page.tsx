import { Suspense } from "react";
import LogClient from "./LogClient";

export default function LogPage() {
  return (
    <Suspense fallback={<main className="p-6 text-gray-600">Loading...</main>}>
      <LogClient />
    </Suspense>
  );
}