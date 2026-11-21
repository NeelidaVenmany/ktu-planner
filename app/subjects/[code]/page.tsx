import { Suspense } from "react";
import SubjectClient from "./SubjectClient";

export default function Page() {
  return (
    <Suspense fallback={<main className="p-6 text-gray-600">Loading...</main>}>
      <SubjectClient />
    </Suspense>
  );
}