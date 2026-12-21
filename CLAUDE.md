# Marginalia — AI-Powered LMS (CLAUDE.md)

College assessment project for **Avishka Singh (SRMCEM, B.Tech CS)**, 24-hour build, delivered in phases.
Deliverables: GitHub repo, live Vercel deployment, README with screenshots + architecture diagram.

## Product
- **Instructors** create/publish courses, upload PDF/DOC/DOCX, generate quizzes from that material with AI, then review/edit/approve questions before publishing.
- **Students** browse/enrol in published courses, read material, take timed quizzes (randomised questions and options), see scores/progress.
- **AI**: questions grounded in uploaded material; guardrails against irrelevant/misleading output and prompt injection.
- **Security**: files and keys private; quiz submissions validated server-side.

## Stack (latest stable only)
Next.js 16 App Router · TypeScript (strict) · Tailwind CSS v4 · shadcn/ui (base-nova, Base UI primitives) · Prisma 7 + PostgreSQL (Neon) via `@prisma/adapter-pg` · Clerk (Core 3) · Vercel Blob (private) · Google Gemini (`@google/genai`) · Zod 4 · Vercel.

## Phase plan
0 Foundation ✅ → 1 Auth, roles, onboarding ✅ → 2 Courses + material upload ✅ → 3 AI quiz generation + guardrails ✅ → 4 Publishing + student catalogue + enrolment ✅ → 5 Quiz attempts + results → 6 Polish, deploy, README.
Stay inside the current phase's scope.

## Speed rules (every phase, top priority)
1. Work fast; speed matters as much as quality. 2. Plan once, execute, no re-planning. 3. Run independent tasks in parallel (tool calls, commands, edits, subagents). 4. Don't re-read files already known; read only what's needed. 5. Batch related changes and commands. 6. One focused test per requirement; lint/typecheck/build once at the end (again only after a fix). 7. Browser checks: one desktop pass and one mobile pass over all new screens together. 8. Slow/blocked for more than a short time: skip, note in the report, continue. 9. Short status lines only, no long reasoning in output.

## Execution & communication rules (every phase)
1. Never wait on slow or hanging operations: short timeouts on every network, database and test command; if one stalls, stop it, note it in the report, move on.
2. All output, progress updates and reports in clear professional English only, even if the user writes Hindi/Hinglish.
3. Be concise: facts, results and decisions in short points, no long narration.

## Secrets policy (every phase)
- May read/update `.env.local` when needed. NEVER print, echo, log or paste secret values (keys, tokens, passwords, connection strings, sign-in tickets) in terminal output, reports, code, comments, commits or error messages. Redact (`postgresql://****`). When a command could echo a secret (e.g. Prisma errors), filter its output.
- Never commit `.env.local` or any file with real secrets. Test accounts created in Clerk for verification must be deleted afterwards.

## Auth architecture (Phase 1)
- Clerk = identity. Our `User` row (by `clerkId`) = source of truth for `role` (`null` until onboarding, then INSTRUCTOR|STUDENT, set once). Role is mirrored to Clerk `publicMetadata.role` from the server only (best-effort). Role is never read from the client, cookies or session claims.
- Lazy sync, no webhook: `getCurrentUser()` upserts the row on first authenticated request and refreshes profile at most every 24h.
- `src/proxy.ts` is a coarse signed-in gate only. Real enforcement is in `src/lib/auth.ts`, called by every page, server action and route handler. Layouts do not re-render on navigation, so pages must call the helper themselves (layouts may too, to get the user).
- Helpers (`src/lib/auth.ts`): `getCurrentUser()` (cached per request, null if signed out) · `requireUser()` (→ /sign-in) · `requireRole(role)` pages: signed out → /sign-in, no role → /onboarding, other role → `forbidden()` (real 403, `src/app/forbidden.tsx`, needs `experimental.authInterrupts`) · `requireUnassigned()` onboarding only · `authorize(role)` for actions/route handlers → `{ok:true,user}|{ok:false,status:401|403}` (no redirect; respond with JSON/error) · `assignRoleOnce(user, role)` atomic `updateMany where role null`, so replays/races cannot change a role.
- Lazy sync email conflicts: if a new clerkId's email already exists in `User`, a *verified* Clerk email re-binds the existing row to the new clerkId (same human, keeps role + courses); an unverified one gets a separate row with placeholder email `<clerkId>@unverified.invalid`. Never crashes, never hands an account to an unverified address.
- Clerk mirror self-heal: `User.clerkRoleSynced` is false until `publicMetadata.role` was written; `getCurrentUser()` retries it in `after()` on later requests until it succeeds.
- Never add an action that changes `User.role`. Ownership checks (e.g. `course.instructorId === user.id`) are required in addition to role checks from Phase 2 on.

## Courses & materials (Phase 2)
- **Ownership** (`src/lib/access.ts`): `requireOwnedCourse` (pages, 404), `findOwnedCourse` / `findOwnedMaterial` (actions/routes), `authorizeMaterialAccess(materialId)` = the ONE permission check for reading a file (owner instructor → ok; other instructor → 404; student → 403; signed out → 401). Phase 4: add the enrolled-student branch there, callers need no change. Writes also scope by `instructorId` in the query itself.
- **Upload pipeline**: browser → `upload()` straight to the **private** Blob store using a token from `POST /api/materials/upload` (auth + INSTRUCTOR + ownership + pathname `materials/<courseId>/<uuid>.<ext>` + 20 MB cap + allowed MIME list; no webhook, so it works on localhost) → server action `processMaterial` re-checks ownership, reads the blob, sniffs real type from bytes (`%PDF-`, ZIP + `word/document.xml`, OLE), creates the row (`PROCESSING`), extracts, normalises, scans, sets `READY`/`FAILED`. Files never pass through a function body, so Vercel's 4.5 MB request limit does not apply. Multipart for files >8 MB; client queue runs 3 at a time. Limits in `src/lib/materials/limits.ts` (20 MB, 25 files/course).
- **Extraction** (`src/lib/materials/extract.ts`): `unpdf` (PDF), `mammoth` (DOCX), `word-extractor` (legacy DOC, best effort), normalised (NFC, invisible/control chars removed, unified newlines, de-hyphenation, whitespace). <20 words or <8 words/page for PDFs = scanned/empty → `FAILED` with a friendly `failureReason`. Text capped at 500k chars.
- **Injection scan** (`src/lib/materials/injection.ts`): regex heuristics + hidden-character count → `Material.injectionFlags` (JSON). Warning only, never blocks. Phase 3 must still treat all text as untrusted data.
- **File access**: `GET /api/materials/[id]/file[?download=1]` streams the private blob after `authorizeMaterialAccess`; blob URL/pathname never reach the client. `Cache-Control: private, no-store`, `nosniff`.
- **Deletion**: material delete removes row + blob; course delete removes rows then every blob under `materials/<courseId>/` (also unfinalised uploads).
- **Recoverable processing** (`src/lib/materials/process.ts`): the `Material` row is created as `UPLOADED` when the upload token is issued (so a closed tab never leaves an invisible file). `extractMaterial(id, mode)` is the only UPLOADED→READY/FAILED path; claiming is a conditional UPDATE (no double processing). Modes: `fresh` (right after upload), `recover` (course page load finds UPLOADED/PROCESSING rows untouched >2 min and runs them in `after()`; blob still missing after 15 min or total age >30 min → `FAILED` with a reason), `retry` (the "Try again" button, `retryMaterial` action). `AutoRefresh` polls the page every 5 s while files are processing.
- **404 status**: `[courseId]/layout.tsx` and `quizzes/[quizId]/layout.tsx` own the ownership check and sit ABOVE every `loading.tsx`, so missing/foreign courses and quizzes return a real HTTP 404. Never add `loading.tsx` at `/instructor` or `/instructor/courses` level (page loading files live in route groups `(home)`, `(list)`, `(workspace)`). The file route returns real 404/403/401.
- DB retries (`src/lib/db.ts`): reads retry on any transient error; writes only on errors raised before the statement was sent (connect timeout), so a write can never run twice.

## AI quiz generation (Phase 3)
- **Model**: `@google/genai` (native Gemini API, server only, key from `serverEnv()`; key format is not checked, new `AQ.` keys work). `GEMINI_MODELS` in `src/lib/ai/config.ts`: `gemini-3.8-flash` (stable, thinking LOW) then fallback `gemini-3.1-flash-lite` on 503/timeout/504. Structured output via `responseMimeType: application/json` + `responseJsonSchema`. 20 s per attempt (own `Promise.race`; the SDK timeout was not honoured), 60 s function limit; model actually used is stored on `GenerationRun.model`. 429 never retried/fallen back.
- **Pipeline** (`src/lib/ai/`): `input.ts` selects text (≤90k chars; larger input is sampled as evenly spaced 4k chunks per material, share ∝ length, order kept) → `prompt.ts` (hardened system prompt, random per-request boundary token, settings are enums only) → `gemini.ts` → `generate.ts` (parse, one retry on malformed JSON, friendly `GenerationError`) → `verify.ts` (per-question checks, see below, then correct answers are spread evenly over A–D) → `run.ts` (DB: rate limit, phases, saving, single regenerate). Pure modules have no `server-only`/DB imports so `npm test` (`tsx --test tests/*.test.ts`, simulated model) runs them.
- **Verifier checks** (each failure is counted per reason in `GenerationRun.details.rejections`): Zod shape · exactly 4 unique non-empty options · no "all/none of the above" or option letters · stem stands alone · no instruction-like text (reuses the injection scan on the output) · verbatim source quote (≥5 words, normalised: case/punctuation/spacing ignored) found in the FULL text of the selected files · not a near-duplicate (Jaccard ≥0.7) of another or an existing question · never more than the requested count.
- **Flow**: `POST /api/quizzes/[quizId]/generate` (instructor+owner) creates a `GenerationRun` (rank-based rate limit, below), returns 202 and continues in `after()`; `GET /api/generations/[runId]` is polled (phase: reading → generating → verifying → saving). Closing the tab does not stop it; RUNNING runs older than 3 min are marked FAILED. Questions are saved with two `createMany` statements (a nested create per question was too slow on Neon).
- **Rate limit** (serverless-safe, DB only): the run row is inserted first, then its rank among the instructor's runs ordered by (createdAt,id) decides: 1 running at a time (409), 6 full generations/hour, 20 single regenerations/hour (429 with minutes left). Concurrent requests cannot both pass.
- **Lifecycle**: quiz `DRAFT` until published (Phase 4). Question `PENDING` (AI output) → `APPROVED`/`REJECTED` by the instructor, any direction. Editing validates like generation, sets `editedAt`, and sends an APPROVED question back to PENDING. Manual questions are `origin MANUAL`, saved APPROVED, optional source quote must exist in the quiz material. The AI only ever INSERTS new pending questions, or replaces ONE question via `regenerateQuestion`, whose UPDATE is guarded by `status in (PENDING,REJECTED) and editedAt null and origin AI`; approved/edited/manual questions can never be overwritten. Single regeneration asks for 3 candidates and keeps the first that verifies.
- **Ownership**: `findOwnedQuiz/Question/Run`, `requireOwnedQuiz` in `access.ts`; every write also scopes through `quiz.course.instructorId`.
- **Env gotcha**: a Windows user-level `GEMINI_API_KEY` overrides `.env.local` (Next/dotenv do not override existing env). If Gemini says "API key not valid" while `.env.local` is right, check `[Environment]::GetEnvironmentVariable('GEMINI_API_KEY','User')`.
- **Testing notes**: integration scripts importing `src/lib/ai/run.ts` run with `TSX_TSCONFIG_PATH=tsconfig.json npx tsx --conditions react-server script.mts` (needs env loaded first). On this machine the first Neon connection can take ~25 s (> the 8 s app timeout): warm up/retry. Node `fetch` to Clerk needs `NODE_OPTIONS=--dns-result-order=ipv4first`.

## Publishing, catalogue, enrolment (Phase 4)
- **Pure rules** in `src/lib/publishing.ts` (tested): course checklist = description ≥50 chars + ≥1 READY material; quiz checklist = ≥1 APPROVED question + time limit 1–180 min (integer). Server actions `setCoursePublished` / `setQuizPublished` re-check the checklist and write with a status-conditional `updateMany` scoped to the owner; the UI (`PublishPanel`) only mirrors it.
- **Unpublish / edit rules** (`EDITABLE_QUIZ = {status: DRAFT, attempts: none}` in every quiz-content write's `where`, so the lock is atomic, not check-then-write): a PUBLISHED quiz is locked (approve/reject/edit/add/regenerate/generate/settings/delete all refused). Unpublish is always allowed and only hides it; once any `Attempt` exists the quiz stays locked forever (even as draft), so scores can never be corrupted. Phase 5 must offer "duplicate quiz" for changes after attempts. Deleting a quiz needs it unlocked. Course unpublish hides it from catalogue, detail, materials and quizzes for everyone incl. enrolled students; enrolments are kept and return on republish. Deleting the last READY file of a published course is refused.
- **Student reads** only through `src/lib/catalogue.ts` (explicit `select`, never `include`): questions are reduced to an APPROVED count; no options, `isCorrect`, explanation, `sourceExcerpt`, `extractedText`, `blobPathname`. Quiz visible = quiz PUBLISHED, ≥1 approved question, course PUBLISHED. Instructor email is never exposed (name only).
- **Catalogue**: `/student/courses` GET form (`q`, `category`, `level`, `page`), 9 per page, offset pagination ordered by `publishedAt desc, id` (stable), page clamped, search = case-insensitive contains on title/summary/category/instructor name.
- **Enrolment**: `enrollInCourse` (STUDENT only, course PUBLISHED, `createMany skipDuplicates` on the `[userId, courseId]` unique = idempotent). Instructors get "role cannot do this".
- **Materials**: `authorizeMaterialAccess` student branch = READY file in a PUBLISHED course the student is enrolled in; everything else 404.
- **Phase 5 hook**: `components/student/quiz-rows.tsx` shows quizzes without links; replace the trailing "Attempts open soon" span with the attempt link. Student routes: `student/(home)`, `student/courses/(list)`, `student/courses/[courseId]` (layout = real 404 for non-published, page in `(view)`), `student/my-courses`.
- **Access matrix** — Course (published): instructor owner full · enrolled student view · non-enrolled student summary + enrol CTA (no files/quizzes) · signed out → sign-in. Course (draft): owner only; others 404. Materials: owner · enrolled student (READY, published course) · others 404 (signed out 401). Quizzes: owner full; enrolled student sees published list (title, count, limit); non-enrolled nothing.

## Route map
`/` public · `/sign-in`, `/sign-up` public (land on `/dashboard`) · `/dashboard` dispatcher (no role → /onboarding, instructor → /instructor, student → /student) · `/onboarding` signed-in users without a role (others redirected home) · `/instructor/**` INSTRUCTOR only (others 403) · `/student/**` STUDENT only (others 403) · `/instructor/courses` list, `/instructor/courses/new`, `/instructor/courses/[courseId]` (workspace, `?tab=overview|materials|quizzes`), `/instructor/courses/[courseId]/edit` (owner only) · `/instructor/courses/[courseId]/quizzes/new`, `/instructor/courses/[courseId]/quizzes/[quizId]` (review board, `?view=pending|approved|rejected`) · `GET /api/materials/[id]/file`, `POST /api/materials/upload`, `POST /api/quizzes/[quizId]/generate`, `GET /api/generations/[runId]`, `POST /api/questions/[questionId]/regenerate` (all instructor + ownership-checked; quiz/question mutations are server actions in `courses/[courseId]/quizzes/actions.ts`). `/student/courses` catalogue, `/student/courses/[courseId]` detail, `/student/my-courses` (STUDENT only). Signed-out access to any protected path → /sign-in. App area: route group `(app)`, `AppShell` + `SidebarNav` (add nav items per phase in `(app)/<role>/layout.tsx`).

## Decisions and gotchas
- **Next 16**: read `node_modules/next/dist/docs/` before using an API. Middleware is `src/proxy.ts`. `cacheComponents`/`partialPrefetching` are NOT enabled (scaffold default removed) — pages are dynamic by default.
- **Clerk Core 3**: use `<Show when="signed-in|signed-out">`, not `SignedIn/SignedOut`. `proxy.ts` protects `/dashboard(.*)`; extend the matcher per phase. Roles live in our `User.role` (null until onboarding); Clerk `publicMetadata` may mirror it for proxy checks.
- **Prisma 7**: client generated to `src/generated/prisma` (git-ignored; run `npx prisma generate`, also in `postinstall`/build). Datasource URL lives in `prisma.config.ts` (`DIRECT_URL` for migrations, falls back to `DATABASE_URL`); runtime uses pooled `DATABASE_URL` through `src/lib/db.ts`. Pin `prisma` CLI to the same version as `@prisma/client`.
- **Env**: all secrets server-only; validated in `src/lib/env.ts` (`serverEnv()`). Real values in `.env.local` (git-ignored). Update `.env.example` whenever a variable is added.
- Shadcn `base-nova` uses Base UI: no `asChild`; use the `render` prop (e.g. `<SheetClose render={<Link .../>}>`). Style links as buttons with `buttonVariants`.
- Files: store only the Blob `pathname`, never a public URL; serve through an authorised route handler.
- Quiz integrity: never send `isCorrect` to the client during an attempt; server owns `expiresAt`, shuffling (`Attempt.layout`) and scoring.
- AI: document text is untrusted data; require structured JSON (Zod-validated) and a verbatim `sourceExcerpt` that must be found in the material; generated questions start `PENDING`.

- **Neon/pg**: connection strings use `?sslmode=verify-full` only. `channel_binding=require` makes `pg` hang on the pooler. `src/lib/db.ts` recycles idle sockets, fails fast (7s) and retries transient connection errors up to 5 times (~35 s worst case, covers Neon cold starts and stalled connects; warm requests never hit a retry) via a Prisma `$allOperations` extension.
- Don't add a root `loading.tsx`: a Suspense boundary above the layouts makes redirects/403s stream late (status 200). Put `loading.tsx` inside route segments below the auth-checking layout.
- Browser verification: no Playwright MCP here; use `playwright-core` with `channel: "msedge"` from the scratchpad, sign in test users with Clerk Backend API sign-in tokens (`/v1/sign_in_tokens` → `/sign-in?__clerk_ticket=`), use `waitUntil: "domcontentloaded"` (Clerk polling prevents `networkidle`). Python file edits: always `encoding="utf-8"`.

## Conventions
- Server Components by default; `"use client"` only for interactivity. Server Actions/route handlers validate input with Zod and check auth + ownership.
- Imports via `@/`. Feature UI in `src/components/<feature>/`, primitives in `src/components/ui/`, shared logic in `src/lib/`.
- No dead code, no placeholder copy, no unused deps. Conventional commits.
- Before finishing any phase: `npm run lint`, `npx tsc --noEmit`, `npm run build` all pass and the app is manually verified.

## Design rules (apply to every phase)
- Editorial, human-designed; must NOT look AI-generated: no generic gradients, glassmorphism, sparkle/emoji decoration, vague slogans.
- Type: **Instrument Serif** (display, `font-display`, h1–h3 by default) + **Inter** (UI/body). Scale tokens: `text-display`, `text-h1`, `text-h2`, `text-h3`, then Tailwind sizes.
- Palette tokens (light only): `paper` (bg), `paper-deep`, `ink`, `ink-soft`, `rule` (hairlines), `vermilion` (single accent, used sparingly), `moss` (success). Hairline borders over shadows; radius ~8px.
- Layout: `.container-page` (max-w-6xl), generous vertical rhythm (`py-20 sm:py-28` sections), `.eyebrow` labels.
- Every section has specific content; every empty state is designed (what it is, why empty, next action). Loading skeletons match the final layout; pending states on buttons; graceful `error.tsx`/`not-found.tsx`.
- Responsive (mobile/tablet/desktop), accessible (skip link, focus rings, labelled controls, reduced motion), consistent.
- Footer always credits "Built by Avishka Singh · SRMCEM".
