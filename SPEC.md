# KTU Study Planner

Mobile-first web app for KTU students (starting with S3 CSE, 2024 scheme) to track
what they have studied and see what to revise next. Built for me and my classmates.

## Stack
- Next.js (App Router, TypeScript, Tailwind). No `src/` folder: pages live in `app/`.
- This project was created with Cache Components enabled. Respect that when fetching data.
- Supabase for auth (email login) and Postgres.
- Env vars in `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  (publishable key). Never use the service_role/secret key in any client code.
  Never commit `.env.local`.
- Use `@supabase/ssr` for cookie-based auth with Next.js.

## Database (already created and seeded in Supabase; do NOT recreate)
- `subjects(id, code, name, scheme, semester, branch)`. 9 rows for S3 CSE, scheme '2024'.
- `modules(id, subject_id, number 1-10, title, topics text[], weightage)`.
  Theory subjects have 4 modules. Labs: PCCSL307 has 1 module of experiments,
  PCCSL308 has 3 modules (Part A, B, C).
- `exams(id, subject_id, exam_date, session, type series1|series2|university, updated_at)`.
  Currently empty. I will enter dates manually in the Supabase dashboard.
- `progress(id, user_id default auth.uid(), module_id, topic, confidence 1-5,
  minutes_spent, studied_at)`.
- Row level security is ON. Any logged-in user can read subjects/modules/exams.
  Users can only read and write their own `progress` rows.
- Do not hardcode "5 modules". Always read modules from the database.

## Pages
1. `/login`: sign up and log in with email and password. Protected routes redirect here.
2. `/` Dashboard: upcoming exam countdowns, and the top "Study this next" suggestions.
3. `/subjects`: list of subjects with the user's coverage percentage each.
4. `/subjects/[code]`: modules and topics, with per-topic confidence and last studied.
5. `/log`: quick log form (subject, module, optional topic, minutes, confidence 1-5).
   Must be usable in under 10 seconds on a phone.
6. Later: `/admin` for entering exam dates (not now).

## Revision priority (deterministic, not LLM-generated)
Put this in `lib/priority.ts` as a pure function with unit tests.

```ts
// Per module (and optionally per topic) for one user
priority =
    3.0 * urgency        // 1 / max(daysToExam, 1); 0 if no exam date is known
  + 2.0 * weakness       // (5 - confidence) / 4, using the latest or average confidence
  + 1.5 * staleness      // min(daysSinceLastStudied / 14, 1)
  + 2.0 * untouched      // 1 if never studied, else 0
  + weightage            // from modules.weightage
```

- Sort descending. Fit the top items into the time the user says they have.
- If no exam date exists for a subject, urgency is 0 and the other terms still work.
- Tests must cover: never-studied beats recently-studied, low confidence beats high,
  closer exam beats farther exam, and missing exam date does not crash.

## Rules
- Mobile-first layout. Keep the UI simple and fast.
- Show "last updated" next to exam dates, since dates can change.
- Progress is private. Never show one user's progress to another.
- Handle empty states (no progress yet, no exam dates yet) with helpful messages.
- Work in small steps. After each step, tell me how to test it in the browser.
- Do not add features that are not listed here.

## Build order
1. Login, signup, protected routes.
2. `/subjects` list reading from Supabase (proves the connection works).
3. `/subjects/[code]` with modules and topics.
4. `/log` form writing to `progress`.
5. `lib/priority.ts` with tests, then the dashboard suggestions.
6. Exam countdowns once dates exist.
