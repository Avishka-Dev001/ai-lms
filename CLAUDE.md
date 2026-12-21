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
0 Foundation ✅ → 1 Auth, roles, onboarding ✅ → 2 Courses + material upload → 3 AI quiz generation + guardrails → 4 Publishing + student catalogue → 5 Quiz attempts + results → 6 Polish, deploy, README.
Stay inside the current phase's scope.

## Secrets policy (every phase)
- May read/update `.env.local` when needed. NEVER print, echo, log or paste secret values (keys, tokens, passwords, connection strings, sign-in tickets) in terminal output, reports, code, comments, commits or error messages. Redact (`postgresql://****`). When a command could echo a secret (e.g. Prisma errors), filter its output.
- Never commit `.env.local` or any file with real secrets. Test accounts created in Clerk for verification must be deleted afterwards.

## Auth architecture (Phase 1)
- Clerk = identity. Our `User` row (by `clerkId`) = source of truth for `role` (`null` until onboarding, then INSTRUCTOR|STUDENT, set once). Role is mirrored to Clerk `publicMetadata.role` from the server only (best-effort). Role is never read from the client, cookies or session claims.
- Lazy sync, no webhook: `getCurrentUser()` upserts the row on first authenticated request and refreshes profile at most every 24h.
- `src/proxy.ts` is a coarse signed-in gate only. Real enforcement is in `src/lib/auth.ts`, called by every page, server action and route handler. Layouts do not re-render on navigation, so pages must call the helper themselves (layouts may too, to get the user).
- Helpers (`src/lib/auth.ts`): `getCurrentUser()` (cached per request, null if signed out) · `requireUser()` (→ /sign-in) · `requireRole(role)` pages: signed out → /sign-in, no role → /onboarding, other role → `forbidden()` (real 403, `src/app/forbidden.tsx`, needs `experimental.authInterrupts`) · `requireUnassigned()` onboarding only · `authorize(role)` for actions/route handlers → `{ok:true,user}|{ok:false,status:401|403}` (no redirect; respond with JSON/error) · `assignRoleOnce(user, role)` atomic `updateMany where role null`, so replays/races cannot change a role.
- Never add an action that changes `User.role`. Ownership checks (e.g. `course.instructorId === user.id`) are required in addition to role checks from Phase 2 on.

## Route map
`/` public · `/sign-in`, `/sign-up` public (land on `/dashboard`) · `/dashboard` dispatcher (no role → /onboarding, instructor → /instructor, student → /student) · `/onboarding` signed-in users without a role (others redirected home) · `/instructor/**` INSTRUCTOR only (others 403) · `/student/**` STUDENT only (others 403). Signed-out access to any protected path → /sign-in. App area: route group `(app)`, `AppShell` + `SidebarNav` (add nav items per phase in `(app)/<role>/layout.tsx`).

## Decisions and gotchas
- **Next 16**: read `node_modules/next/dist/docs/` before using an API. Middleware is `src/proxy.ts`. `cacheComponents`/`partialPrefetching` are NOT enabled (scaffold default removed) — pages are dynamic by default.
- **Clerk Core 3**: use `<Show when="signed-in|signed-out">`, not `SignedIn/SignedOut`. `proxy.ts` protects `/dashboard(.*)`; extend the matcher per phase. Roles live in our `User.role` (null until onboarding); Clerk `publicMetadata` may mirror it for proxy checks.
- **Prisma 7**: client generated to `src/generated/prisma` (git-ignored; run `npx prisma generate`, also in `postinstall`/build). Datasource URL lives in `prisma.config.ts` (`DIRECT_URL` for migrations, falls back to `DATABASE_URL`); runtime uses pooled `DATABASE_URL` through `src/lib/db.ts`. Pin `prisma` CLI to the same version as `@prisma/client`.
- **Env**: all secrets server-only; validated in `src/lib/env.ts` (`serverEnv()`). Real values in `.env.local` (git-ignored). Update `.env.example` whenever a variable is added.
- Shadcn `base-nova` uses Base UI: no `asChild`; use the `render` prop (e.g. `<SheetClose render={<Link .../>}>`). Style links as buttons with `buttonVariants`.
- Files: store only the Blob `pathname`, never a public URL; serve through an authorised route handler.
- Quiz integrity: never send `isCorrect` to the client during an attempt; server owns `expiresAt`, shuffling (`Attempt.layout`) and scoring.
- AI: document text is untrusted data; require structured JSON (Zod-validated) and a verbatim `sourceExcerpt` that must be found in the material; generated questions start `PENDING`.

- **Neon/pg**: connection strings use `?sslmode=verify-full` only. `channel_binding=require` makes `pg` hang on the pooler. `src/lib/db.ts` recycles idle sockets, fails fast (8s) and retries transient connection errors up to 3 times via a Prisma `$allOperations` extension.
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
