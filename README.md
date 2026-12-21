# Marginalia

**An AI-assisted learning management system. Instructors upload their own course material, Gemini drafts quiz questions that quote the exact passage they came from, the instructor reviews and approves them, and enrolled students take timed, server-graded quizzes.**

|  |  |
|---|---|
| **Live demo** | [_Add the Vercel URL here after deployment_ ](https://avi-ai-lms.vercel.app/)|
| **Repository** | https://github.com/Avishka-Dev001/ai-lms |

**Submitted by:** Avishka Singh · SRMCEM · B.Tech Computer Science · Roll No. 2301220100058

![Landing page](docs/screenshots/01-landing.png)

---

## Contents

1. [Demo accounts](#1-demo-accounts)
2. [Overview and features](#2-overview-and-features)
3. [Screenshots](#3-screenshots)
4. [Tech stack](#4-tech-stack)
5. [Architecture](#5-architecture)
6. [Data model](#6-data-model)
7. [Setup and installation](#7-setup-and-installation)
8. [Environment variables](#8-environment-variables)
9. [How to use](#9-how-to-use)
10. [AI integration and guardrails](#10-ai-integration-and-guardrails)
11. [Security measures](#11-security-measures)
12. [Design and technical decisions](#12-design-and-technical-decisions)
13. [Testing](#13-testing)
14. [Assumptions](#14-assumptions)
15. [Known limitations and future work](#15-known-limitations-and-future-work)
16. [Project structure](#16-project-structure)

---

## 1. Demo accounts

> **Demo accounts only.** They exist so the project can be reviewed without signing up. They hold no real data.

| Role | Email | Password |
|---|---|---|
| Instructor | `demo.instructor+clerk_test@example.com` | `Marginalia#Demo2026` |
| Student | `demo.student+clerk_test@example.com` | `Marginalia#Demo2026` |

Both accounts sign in at `/sign-in`. The instructor owns a published course with real study material and an approved, published quiz. The student is enrolled and has one finished attempt, so results, progress and the instructor statistics all show real numbers.

Anyone can also create a new account with email, Google or GitHub, then choose a role once on the onboarding screen.

---

## 2. Overview and features

Marginalia solves one problem: AI quiz generators invent questions, and an instructor cannot trust them. Here every generated question must **quote a passage that really exists in the uploaded file**, a human approves it before any student sees it, and all scoring happens on the server.

### Instructor panel
- Create, edit, publish and unpublish courses (title, summary, description, category, level).
- Upload **PDF, DOC and DOCX** files (up to 20 MB each, 25 per course). Files go straight from the browser to a **private** blob store; text is extracted and scanned on the server.
- Generate a quiz from selected files: choose 5, 10, 15 or 20 questions and a difficulty (easy, medium, hard). A live progress panel shows reading, generating, verifying and saving.
- **Review board**: approve, reject, edit, add manual questions, or regenerate a single question. Every question shows the source passage it was drawn from.
- **Publish checklist** for courses and quizzes (what is still missing, and why the button is disabled).
- Quiz settings: time limit (1 to 180 minutes), pass mark, optional number of questions per attempt.
- **Results**: per quiz (attempts, average score, pass rate, hardest questions) and per course (enrolments, activity in the last 7 days).
- **Duplicate** a locked quiz into a new editable draft, so a quiz that already has attempts is never altered.

### Student panel
- Browse the course catalogue with search, category and level filters and pagination; enrol in one click.
- Read and download course material, only for courses you are enrolled in.
- Take timed quizzes with randomised question and option order.
- Result page with the score, pass or fail, the correct answer, an explanation and the source quote for every question.
- Unlimited retakes, with best and latest score shown.
- Progress page across all courses.

### Assessment engine
- The server owns the clock, the shuffling and the grading. The browser never receives which option is correct while a quiz is running.
- Answers autosave, survive a refresh, and an attempt that runs out of time is closed from what was already saved.

---

## 3. Screenshots

### Public pages

| Landing | Sign in |
|---|---|
| ![Landing](docs/screenshots/01-landing.png) | ![Sign in](docs/screenshots/02-sign-in.png) |

| Onboarding (role choice, once) |
|---|
| ![Onboarding](docs/screenshots/03-onboarding.png) |

### Instructor

| Dashboard | Course workspace |
|---|---|
| ![Instructor dashboard](docs/screenshots/04-instructor-dashboard.png) | ![Course workspace](docs/screenshots/05-course-workspace.png) |

| Materials | Quiz generation settings |
|---|---|
| ![Materials](docs/screenshots/06-materials.png) | ![Generation](docs/screenshots/07-generation.png) |

| Review board | Publish checklist |
|---|---|
| ![Review board](docs/screenshots/08-review-board.png) | ![Publish checklist](docs/screenshots/09-publish-checklist.png) |

| Quiz results |
|---|
| ![Instructor results](docs/screenshots/16-instructor-results.png) |

### Student

| Catalogue | Course detail |
|---|---|
| ![Catalogue](docs/screenshots/10-student-catalogue.png) | ![Course detail](docs/screenshots/11-course-detail.png) |

| Quiz introduction | Quiz player with timer |
|---|---|
| ![Quiz intro](docs/screenshots/12-quiz-intro.png) | ![Quiz player](docs/screenshots/13-quiz-player.png) |

| Result and review | Progress |
|---|---|
| ![Result](docs/screenshots/14-result-review.png) | ![Progress](docs/screenshots/15-student-progress.png) |

### Mobile (390 px)

| Landing | Quiz player | Result | Catalogue |
|---|---|---|---|
| ![](docs/screenshots/m-01-landing.png) | ![](docs/screenshots/m-02-quiz-player.png) | ![](docs/screenshots/m-03-result.png) | ![](docs/screenshots/m-04-catalogue.png) |

> The AI generation itself is not shown running because the Gemini free tier was rate-limited (HTTP 429) when the screenshots were taken. The generation pipeline is covered by automated tests with a simulated model (see [Testing](#13-testing)).

---

## 4. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 16.5** (App Router) with **React 19** | Server Components and Server Actions keep authorisation and grading on the server; route handlers for upload and generation. |
| Language | **TypeScript 5** (strict) | Shared types between database, server and UI. |
| Styling | **Tailwind CSS 4**, **shadcn/ui** (base-nova, Base UI primitives) | Accessible primitives with full control over the visual design. |
| Fonts | **Instrument Serif** and **Inter** | An editorial look: serif for headings, a clean sans for the interface. |
| Database | **PostgreSQL on Supabase** (Mumbai) | Relational data with real constraints. Mumbai keeps latency low for the target users and matches the Vercel region. |
| ORM | **Prisma 7** with `@prisma/adapter-pg` | Typed queries, migrations, and a plain `pg` pool that works with Supabase's transaction pooler. |
| Auth | **Clerk** (Core 3) | Identity, social login and sessions without storing passwords. Roles live in our own database. |
| File storage | **Vercel Blob** (private store) | Files are never public; they are streamed through an authorised route. |
| AI | **Google Gemini** via `@google/genai` | Native structured JSON output. `gemini-3.8-flash` first, `gemini-3.1-flash-lite` as fallback. |
| Validation | **Zod 4** | One schema for every server action, route handler and model response. |
| Extraction | `unpdf`, `mammoth`, `word-extractor` | Pure JavaScript text extraction for PDF, DOCX and legacy DOC. |
| Hosting | **Vercel** (function region `bom1`) | Zero-config deployment for Next.js. |
| Tests | Node's built-in test runner with `tsx` | No extra framework needed for pure-logic tests. |

---

## 5. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js UI<br/>React 19]
  end

  subgraph Vercel["Vercel (region bom1)"]
    PX[proxy.ts<br/>signed-in gate]
    SA[Server Actions<br/>and Route Handlers]
    LIB[Domain logic<br/>auth, access, attempts,<br/>AI pipeline]
  end

  CL[(Clerk<br/>identity)]
  DB[(Supabase Postgres<br/>Mumbai)]
  BL[(Vercel Blob<br/>private store)]
  GM[Google Gemini]

  UI -->|requests| PX --> SA --> LIB
  UI -.->|direct upload with<br/>short-lived token| BL
  LIB --> DB
  LIB -->|stream after<br/>permission check| BL
  LIB -->|structured JSON| GM
  UI --> CL
  LIB -->|verify session| CL
```

**How it fits together**

- `proxy.ts` is only a coarse "signed in?" gate. The real checks (role, ownership, enrolment, published status) run in every page, Server Action and route handler through `src/lib/auth.ts` and `src/lib/access.ts`.
- Clerk proves who the user is. The `User` table in our database decides the role, which is set once at onboarding and can never be changed by an action.
- Uploads go from the browser **directly** to private Blob storage using a short-lived token issued after an ownership check, so large files never pass through a function body (Vercel's request limit is 4.5 MB).
- Downloads always pass through `GET /api/materials/[id]/file`, which checks permission and streams the file. The storage URL is never sent to the browser.
- The database is reached through Supabase's **transaction pooler** (port 6543), which suits many short-lived serverless functions. Migrations use the session pooler (port 5432).

### AI quiz generation flow

```mermaid
flowchart TD
  A[Instructor picks files, count, difficulty] --> B[POST /api/quizzes/id/generate]
  B --> C{Auth, ownership,<br/>quiz unlocked,<br/>rate limit}
  C -->|no| X[403 / 404 / 409 / 429]
  C -->|yes| D[Create GenerationRun<br/>return 202]
  D --> E[after: select text,<br/>max 90k characters]
  E --> F[Hardened prompt<br/>random boundary token,<br/>document = untrusted data]
  F --> G[Gemini: structured JSON<br/>flash, fallback flash-lite]
  G --> H[Parse and validate with Zod<br/>one retry if malformed]
  H --> I[Verify every question]
  I --> J{Quote found verbatim<br/>in the source files?}
  J -->|no| R[Reject, count the reason]
  J -->|yes| K[Save as PENDING]
  K --> L[Instructor reviews:<br/>approve, edit, reject]
  L --> M[Only APPROVED questions<br/>can reach students]
```

The browser polls `GET /api/generations/[runId]` for the current phase (reading, generating, verifying, saving). Closing the tab does not stop the run.

### Quiz attempt lifecycle

```mermaid
stateDiagram-v2
  [*] --> IN_PROGRESS: Start (enrolled, quiz and course published)<br/>server sets expiresAt and the shuffled layout
  IN_PROGRESS --> IN_PROGRESS: Autosave one answer<br/>(option must belong to that question)
  IN_PROGRESS --> SUBMITTED: Submit on time (deadline + 15 s grace)<br/>graded on the server
  IN_PROGRESS --> EXPIRED: Deadline + grace passed<br/>graded from saved answers only
  SUBMITTED --> [*]: Locked, never changes
  EXPIRED --> [*]: Locked, never changes
```

---

## 6. Data model

| Model | Purpose |
|---|---|
| `User` | One row per Clerk user. Holds the **role** (`INSTRUCTOR` or `STUDENT`, null until onboarding). |
| `Course` | Owned by an instructor. `DRAFT` or `PUBLISHED`. Has a unique slug, category and level. |
| `Enrollment` | A student in a course. Unique on user and course, so enrolling twice is harmless. |
| `Material` | An uploaded file: private blob **pathname** (never a URL), processing status, extracted text, page and word counts, prompt-injection scan result. |
| `Quiz` | Belongs to a course. Time limit, pass mark, optional questions per attempt. `DRAFT` or `PUBLISHED`. |
| `QuizMaterial` | Which files a quiz was generated from. |
| `Question` | Prompt, explanation, a verbatim **source excerpt**, difficulty, status (`PENDING`, `APPROVED`, `REJECTED`), origin (`AI` or `MANUAL`). |
| `Option` | Four per question, exactly one with `isCorrect`. |
| `GenerationRun` | Audit trail of every AI call: model used, counts, phase, rejection reasons. Also drives the rate limit. |
| `Attempt` | One try at a quiz: server `expiresAt`, status, score, and the stored shuffled `layout`. |
| `AttemptAnswer` | One row per question of a finished attempt: the chosen option and whether it was correct. |

A partial unique index (`Attempt_one_in_progress`) guarantees a student can have only one in-progress attempt per quiz.

---

## 7. Setup and installation

**Prerequisites:** Node.js 20 or newer (developed on Node 24), npm, and free accounts for Clerk, Supabase, Vercel (for Blob) and Google AI Studio.

### 1. Clone and install

```bash
git clone https://github.com/Avishka-Dev001/ai-lms.git
cd ai-lms
npm install        # also runs `prisma generate`
```

### 2. Create the services

1. **Clerk** (https://dashboard.clerk.com): create an application, enable Email, Google and GitHub sign-in, and copy the publishable key and secret key.
2. **Supabase** (https://supabase.com/dashboard): create a project (Mumbai or any region near you). The Data API can stay disabled. Open **Connect** and copy two connection strings: the **transaction pooler** (port 6543) and the **session pooler** (port 5432).
3. **Vercel Blob** (https://vercel.com/dashboard, Storage): create a **private** Blob store and copy its read/write token.
4. **Gemini** (https://aistudio.google.com/apikey): create an API key.

### 3. Configure the environment

```bash
cp .env.example .env.local
```

Fill in every value in `.env.local`. See [Environment variables](#8-environment-variables). Never commit this file; it is git-ignored.

### 4. Create the database tables

```bash
npx prisma migrate deploy
npx prisma migrate status      # should say: Database schema is up to date!
```

### 5. Run it

```bash
npm run dev                    # http://localhost:3000
```

Sign up, choose a role, and follow [How to use](#9-how-to-use).

### Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Generates the Prisma client and builds for production |
| `npm start` | Runs the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check without emitting |
| `npm test` | Runs the unit tests |

### Deploying to Vercel

1. Import the GitHub repository in Vercel. `vercel.json` already sets the function region to `bom1` (Mumbai); the build command is `npm run build`.
2. Add every variable from the table below in the project settings. Set `NEXT_PUBLIC_APP_URL` to the final `https://<project>.vercel.app` address, then redeploy once.
3. Connect the private Blob store under **Storage**, which provides `BLOB_READ_WRITE_TOKEN`.
4. In Clerk, add the deployed URL to the allowed origins and redirect URLs.
5. Migrations are **not** run by the build. Run `npx prisma migrate deploy` from your machine with `DIRECT_URL` set whenever the schema changes.

The long-running routes (AI generation, extraction, single-question regeneration) declare `maxDuration = 60`, which is within the Vercel Hobby limits.

---

## 8. Environment variables

Names only; real values go in `.env.local` locally and in the Vercel project settings in production. All of them are read on the server through `src/lib/env.ts` except the ones prefixed `NEXT_PUBLIC_`.

| Variable | Purpose | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public base URL of the app (used for metadata and social images). `http://localhost:3000` locally, the Vercel URL in production. | Your own URL |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk key used by the browser. | Clerk dashboard, API keys |
| `CLERK_SECRET_KEY` | Clerk server key (verify sessions, read and update users). | Clerk dashboard, API keys |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Sign-in route. Set to `/sign-in`. | Fixed value |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Sign-up route. Set to `/sign-up`. | Fixed value |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Where to go after sign-in. Set to `/dashboard`. | Fixed value |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Where to go after sign-up. Set to `/dashboard`. | Fixed value |
| `DATABASE_URL` | Runtime database connection: Supabase **transaction pooler**, port 6543. | Supabase, Connect |
| `DIRECT_URL` | Migrations only: Supabase **session pooler**, port 5432, same host. | Supabase, Connect |
| `BLOB_READ_WRITE_TOKEN` | Read/write access to the private Blob store. | Vercel, Storage, Blob store |
| `GEMINI_API_KEY` | Gemini API key, server only. | Google AI Studio |

`.env.example` in the repository lists the same variables with comments.

> **Troubleshooting:** if Gemini answers "API key not valid" although the key in `.env.local` is correct, an operating-system or shell variable named `GEMINI_API_KEY` is overriding it. Unset that variable and restart.

---

## 9. How to use

### Instructor flow

1. **Sign up**, choose **Instructor** on the onboarding screen (this choice is permanent).
2. **New course**: fill in title, summary, description, category and level. It starts as a draft.
3. **Materials** tab: drag in PDF, DOC or DOCX files. Wait until each shows **Ready** (scanned or empty PDFs are rejected with a clear reason).
4. **Quizzes** tab, **New quiz**: pick the files, the number of questions and the difficulty, then **Generate**. Watch the progress panel.
5. **Review board**: read each question against its source quote. Approve, edit, reject, regenerate one question, or add your own. Only approved questions count.
6. Set the **time limit** and **pass mark**, then **Publish quiz** once the checklist is complete.
7. **Publish course** so it appears in the catalogue.
8. After students take the quiz, open **View results** for averages, pass rate and the hardest questions, or the course **Results** tab for activity.
9. To change a quiz that already has attempts, use **Duplicate as new draft**. The original stays untouched.

### Student flow

1. **Sign up**, choose **Student**.
2. Open the **Catalogue**, search or filter, open a course and **Enrol**.
3. Read or download the material, then open a quiz and **Start**.
4. Answer in the player. The timer counts down, answers save automatically, and the navigator shows which questions are done. **Submit** asks for confirmation; at zero the quiz submits itself.
5. Read the **result**: score, pass or fail, the correct answers, explanations and source quotes.
6. **Retake** as often as you like. **Progress** shows your best and latest score for every quiz.

---

## 10. AI integration and guardrails

The model is treated as an untrusted drafting assistant. Each layer below is enforced in code, not left to the prompt.

| Layer | What it does | What it prevents |
|---|---|---|
| **Grounded input** | Only the text of the files the instructor selected is sent (up to 90,000 characters; larger sets are sampled evenly across files). | Questions about things that are not in the course material. |
| **Hardened prompt** | The document is fenced by a random per-request boundary token and labelled as data. Settings (count, difficulty) are enums, never free text. | Prompt injection through an uploaded file or through form fields. |
| **Injection scan on upload** | Pattern checks and a hidden-character count on every file; results are shown to the instructor as a warning. | A poisoned file going unnoticed. |
| **Structured output** | Gemini must return JSON matching a schema, validated again with Zod. One retry on malformed output. | Free-form text, broken questions, unexpected fields. |
| **Verbatim source quote** | Each question must include a passage of at least five words. After normalising case, punctuation and spacing, it must be found in the full text of the selected files. | Invented facts and hallucinated answers. |
| **Shape checks** | Exactly four unique, non-empty options; no "all of the above" or "none of the above"; no option letters inside the text; the question must stand alone. | Weak, ambiguous or tricky questions. |
| **Instruction check on output** | The model's output is scanned with the same injection rules. | Instructions smuggled into a question. |
| **Duplicate check** | Near-duplicates of other generated or existing questions (Jaccard similarity of 0.7 or more) are dropped. | Repeated questions. |
| **Even answer spread** | Correct answers are distributed across A to D. | A model that always puts the answer in the same slot. |
| **Human approval** | Every question starts as `PENDING`. Only an instructor can approve it, and editing an approved question sends it back to pending. | Unreviewed AI content reaching students. |
| **Overwrite protection** | The AI can only add new pending questions or replace one still-pending, unedited AI question. Approved, edited and manual questions can never be overwritten. | The AI undoing an instructor's work. |
| **Rate limit** | One running generation per instructor, 6 full generations and 20 single regenerations per hour, counted from database rows. | Cost abuse, across serverless instances. |
| **Honest failures** | If the material is too thin, fewer questions are returned along with the reasons. If Gemini is busy or rate-limited, the instructor gets a clear message and nothing is lost. | Padding with weak questions; silent failures. |

Every run is stored in `GenerationRun` with the model used, how many questions were accepted, and a count per rejection reason.

---

## 11. Security measures

- **Server-side authorisation everywhere.** Role, ownership, enrolment, published status and timing are checked in every page, Server Action and route handler. The proxy is only a first gate.
- **Roles come from the database**, are set once with an atomic `UPDATE ... WHERE role IS NULL`, and no action can change them afterwards. They are never read from the client, a cookie or a token claim.
- **Real status codes.** Wrong role returns 403, someone else's course or attempt returns 404, signed out returns a redirect to sign-in or 401.
- **Private files.** Only the blob pathname is stored. Files are served through an authorised route with `Cache-Control: private, no-store` and `nosniff`. The real file type is sniffed from the bytes, not trusted from the extension.
- **Upload limits.** 20 MB and 25 files per course, allowed types only, pathname fixed by the server.
- **No answer data before submission.** The player loads only question text and option text. Correct flags, explanations and source quotes exist only in the result query for a student's own finished attempt. The page HTML and the React payload were inspected during testing.
- **Server-owned quiz integrity.** The deadline, the shuffle and the score are computed on the server. A submitted option must belong to the question it answers. Finishing an attempt is a single atomic claim, so a double submit or a race grades once. A late submission beyond the 15-second grace period is graded from saved answers only.
- **Student read models** use explicit `select`, never `include`, so a new column can never leak by accident. Instructor emails are never exposed.
- **Secrets.** Server-only environment variables validated in `src/lib/env.ts`; `server-only` guards on server modules; `.env*` is git-ignored; the git history was scanned for key patterns before pushing.
- **Security headers** (`next.config.ts`): `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`; the `X-Powered-By` header is removed.
- **Database TLS** is verified against the Supabase certificate authority instead of being disabled.

---

## 12. Design and technical decisions

- **Roles in our database, identity in Clerk.** This keeps the role rule (set once, never changed) under our control and testable. A lazy sync on the first request replaces a webhook, so it also works on localhost.
- **Direct-to-blob uploads.** Avoids Vercel's 4.5 MB request limit and keeps memory use low. The material row is created when the upload token is issued, so a closed tab never leaves a file that nobody can see, and a recovery path re-processes stuck files.
- **Layout stored on the attempt.** The shuffled order of questions and options is saved as JSON when the attempt starts. A refresh or a resume therefore shows exactly the same order, and the server can validate an answer against the stored layout.
- **15-second grace period.** The browser submits at zero, and network delay should not turn a correct on-time submission into a failure. Beyond the grace period the attempt is marked `EXPIRED` and graded only from answers that were already autosaved.
- **Lazy closing of overdue attempts instead of a cron job.** Any read of the quiz (student intro, progress, instructor results) closes overdue attempts first, which needs no scheduler and works on the Vercel Hobby plan.
- **Quiz lock rule.** A published quiz, or any quiz that has an attempt, is read-only. This makes scores impossible to corrupt, and "duplicate as new draft" is the supported way to change one.
- **Moved from Neon to Supabase.** The Neon connection from the development machine timed out often, and the code had grown retry and idle-recycling workarounds. Supabase in Mumbai connects in about half a second, so the workarounds were removed and replaced with a small pool, the transaction pooler and verified TLS.
- **No `prepared statement` configuration needed.** `node-postgres` sends unnamed statements, which is compatible with transaction-mode pooling.
- **1-bit dither design system.** The visual identity is an ordered (Bayer) dither in the brand colours (ink, deep green, vermilion on warm paper), used for the hero, auth panels, dividers, empty states, progress bars, the score ring and skeletons. The canvases are tiny and scaled with pixelated rendering, pause when off-screen or in a hidden tab, and show a static frame when `prefers-reduced-motion` is set. The base stays editorial: Instrument Serif and Inter.
- **Clerk themed in code.** The sign-in and sign-up screens, the user menu and the profile pop-ups use Clerk's `appearance` and `localization` options so they match the rest of the app.
- **Server components by default.** Client components are used only for interaction (the player, the uploader, the generation panel, count-up numbers, the dither canvas).

---

## 13. Testing

```bash
npm test
```

**19 automated tests** run in a fraction of a second and need no database or network:

| Area | What is covered |
|---|---|
| AI pipeline (15) | Prompt hardening, schema validation, the verbatim-quote check, duplicate and instruction rejection, answer spreading, partial results, malformed-JSON retry, input sampling. Uses a simulated model. |
| Publishing rules (3) | Course and quiz checklists, boundary values for the time limit and description length. |
| Attempt rules (4) | Layout and shuffle, answer validation (an option from another question is rejected), grace period, pass mark. |

Beyond the unit tests, the following were verified against the real database and in a real browser during development: start and resume keep the same order; the player payload (HTML and React payload) contains no answer data; autosave survives a refresh; auto-submit at zero; a late submission beyond the grace period is finalised from saved answers; a double submit and two concurrent submits grade exactly once; another student cannot read, save to or submit someone else's attempt; a student who is not enrolled cannot start; retakes show best and latest; duplicating a locked quiz leaves the original locked; instructor statistics match the database.

`npm run lint`, `npm run typecheck` and `npm run build` also pass.

---

## 14. Assumptions

- Users sign in through Clerk; the role is chosen once and is permanent.
- Course material is text-based. Scanned image PDFs are rejected with a clear message because there is no OCR.
- Questions are single-answer multiple choice with exactly four options.
- A student may have only one attempt in progress per quiz, and may retake without limit.
- Gemini's free tier is enough for a demo; heavy use may hit rate limits, which the app reports instead of failing silently.
- A development Clerk instance is acceptable for the demonstration, so a "Development mode" notice appears on the auth screens.

---

## 15. Known limitations and future work

- **No cron job.** An attempt that nobody opens again stays `IN_PROGRESS` in the database until the next read of that quiz; it is excluded from statistics. A scheduled job could close them.
- **No OCR** for scanned documents, and no support for images inside documents.
- **Multiple choice only**; no short answers, multi-select or question images.
- **Real-model regeneration of a single question** was blocked by Gemini quota (HTTP 429) during testing. The failure path is verified (the original question is kept, with a friendly message), and the success path is covered by tests with a simulated model.
- **Per-attempt analytics** are limited to the averages, pass rate and hardest questions; there is no per-student drill-down for instructors yet.
- **Email notifications** (enrolment, results) are not implemented.
- **Next.js and Turbopack** print a multiple-lockfile root warning on machines with other lockfiles in a parent folder; it does not affect the build.

---

## 16. Project structure

```
ai-lms/
├── prisma/
│   ├── schema.prisma              # data model
│   └── migrations/                # SQL migrations (incl. the one-in-progress index)
├── public/                        # PWA icons (192, 512)
├── docs/screenshots/              # images used in this README
├── tests/                         # ai-pipeline, publishing, attempts
├── src/
│   ├── proxy.ts                   # coarse signed-in gate (Next 16 middleware)
│   ├── app/
│   │   ├── page.tsx               # landing
│   │   ├── (auth)/                # sign-in, sign-up (split layout)
│   │   ├── onboarding/            # one-time role choice
│   │   ├── dashboard/             # role dispatcher
│   │   ├── (app)/
│   │   │   ├── instructor/        # courses, materials, quizzes, review board, results
│   │   │   └── student/           # catalogue, course, quiz intro/player/result, progress
│   │   ├── api/                   # materials (upload, file), quizzes (generate),
│   │   │                          #   generations (status), questions (regenerate)
│   │   ├── icon.svg, apple-icon.png, manifest.ts, opengraph-image.png, ...
│   │   └── globals.css            # design tokens, dither and motion utilities
│   ├── components/
│   │   ├── ui/                    # shadcn primitives
│   │   ├── dither/                # canvas, band, progress, ring, empty-state art
│   │   ├── landing/ auth/ app/    # marketing, auth shell, app shell, stat cards
│   │   ├── courses/ quizzes/ publishing/ student/
│   │   └── layout/
│   └── lib/
│       ├── auth.ts, access.ts     # identity, roles, ownership checks
│       ├── db.ts, supabase-ca.ts  # Prisma client, pooled connection, TLS
│       ├── env.ts                 # validated environment
│       ├── courses.ts, catalogue.ts, publishing.ts
│       ├── attempts.ts, attempt-rules.ts, results.ts
│       ├── materials/             # upload, extraction, injection scan, storage
│       ├── ai/                    # config, prompt, gemini, generate, verify, run
│       └── clerk-appearance.ts    # Clerk theme
├── .env.example                   # every variable, documented
├── vercel.json                    # region bom1
└── CLAUDE.md                      # working notes and decisions for each phase
```
