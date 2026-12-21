import "server-only";
import type { Difficulty } from "@/generated/prisma/enums";
import type { UserWithRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { EDITABLE_QUIZ } from "@/lib/publishing";
import { GEMINI_MODEL, RATE_LIMIT, STALE_RUN_MS } from "./config";
import { GenerationError } from "./errors";
import { generateQuestions, type GenerateOutcome } from "./generate";
import { callGemini } from "./gemini";
import type { SourceMaterial } from "./input";

const ofInstructor = (id: string) => ({ quiz: { course: { instructorId: id } } });

/** Runs that never finished (function killed, tab closed) must not block the rate limiter or spin forever. */
export async function expireStaleRuns(where: object) {
  await db.generationRun.updateMany({
    where: { ...where, status: "RUNNING", createdAt: { lt: new Date(Date.now() - STALE_RUN_MS) } },
    data: { status: "FAILED", phase: null, failureReason: "The generation was interrupted before it finished. Nothing was added; please try again.", finishedAt: new Date() },
  });
}

export type StartResult = { ok: true; runId: string } | { ok: false; status: 409 | 429; message: string };

/**
 * Rate limit that works on serverless: the state lives in GenerationRun rows, not in memory.
 * The run is inserted first, then its rank among the instructor's runs (ordered by createdAt, id) decides.
 * Two simultaneous requests therefore always rank differently, so the limit cannot be raced past.
 * Limits: one running generation at a time, RATE_LIMIT.bulkPerHour full generations and singlePerHour single-question regenerations per hour.
 */
export async function startRun(user: UserWithRole, quizId: string, count: number, difficulty: Difficulty): Promise<StartResult> {
  await expireStaleRuns(ofInstructor(user.id));
  const run = await db.generationRun.create({ data: { quizId, model: GEMINI_MODEL, requestedCount: count, difficulty, phase: "reading" }, select: { id: true, createdAt: true } });
  const before = { OR: [{ createdAt: { lt: run.createdAt } }, { createdAt: run.createdAt, id: { lt: run.id } }] };
  const mine = ofInstructor(user.id);

  if ((await db.generationRun.count({ where: { ...mine, status: "RUNNING", ...before } })) > 0) {
    await db.generationRun.delete({ where: { id: run.id } });
    return { ok: false, status: 409, message: "A generation is already running. Wait for it to finish, then try again." };
  }
  const single = count === 1;
  const limit = single ? RATE_LIMIT.singlePerHour : RATE_LIMIT.bulkPerHour;
  const windowWhere = { ...mine, requestedCount: single ? 1 : { gt: 1 }, createdAt: { gt: new Date(Date.now() - RATE_LIMIT.windowMs) } };
  const earlier = await db.generationRun.findMany({ where: { ...windowWhere, ...before }, orderBy: { createdAt: "asc" }, select: { createdAt: true }, take: limit });
  if (earlier.length >= limit) {
    await db.generationRun.delete({ where: { id: run.id } });
    const minutes = Math.max(1, Math.ceil((earlier[0].createdAt.getTime() + RATE_LIMIT.windowMs - Date.now()) / 60_000));
    return { ok: false, status: 429, message: `You have reached the limit of ${limit} ${single ? "question regenerations" : "quiz generations"} per hour. Try again in about ${minutes} ${minutes === 1 ? "minute" : "minutes"}.` };
  }
  return { ok: true, runId: run.id };
}

async function loadSources(quizId: string): Promise<{ materials: SourceMaterial[]; existing: string[] }> {
  const [links, questions] = await Promise.all([
    db.quizMaterial.findMany({ where: { quizId, material: { status: "READY", extractedText: { not: null } } }, select: { material: { select: { id: true, title: true, extractedText: true } } } }),
    db.question.findMany({ where: { quizId }, select: { prompt: true } }),
  ]);
  return { materials: links.map((l) => ({ id: l.material.id, title: l.material.title, text: l.material.extractedText ?? "" })), existing: questions.map((q) => q.prompt) };
}

const details = (o: GenerateOutcome) => ({ rejections: o.rejections, input: o.input });
const recordModel = (runId: string) => (model: string) => void db.generationRun.update({ where: { id: runId }, data: { model } }).catch(() => null);

async function finish(runId: string, data: { status: "SUCCEEDED" | "REJECTED" | "FAILED"; acceptedCount?: number; rejectedCount?: number; failureReason?: string; details?: object }) {
  await db.generationRun.update({ where: { id: runId }, data: { phase: null, finishedAt: new Date(), ...data } });
}

function fail(runId: string, error: unknown) {
  if (!(error instanceof GenerationError)) console.error("Generation failed:", error instanceof Error ? error.name : "unknown error");
  const message = error instanceof GenerationError ? error.message : "Something went wrong while generating. Nothing was changed; please try again.";
  return finish(runId, { status: "FAILED", failureReason: message }).catch(() => null);
}

/** Full generation for a quiz. Only ever ADDS pending questions; existing questions are never touched. Never throws. */
export async function executeRun(runId: string, quizId: string, count: number, difficulty: Difficulty, call = callGemini): Promise<void> {
  const setPhase = (phase: string) => db.generationRun.update({ where: { id: runId }, data: { phase } }).then(() => undefined);
  try {
    const { materials, existing } = await loadSources(quizId);
    await setPhase("reading");
    const out = await generateQuestions({ call, materials, count, difficulty, existingPrompts: existing, onPhase: setPhase, onModel: recordModel(runId) });
    await setPhase("saving");
    const last = await db.question.aggregate({ where: { quizId }, _max: { position: true } });
    const base = (last._max.position ?? -1) + 1;
    // Two set-based statements instead of one create per question keeps this fast on a remote database.
    const ids = out.accepted.map(() => crypto.randomUUID());
    await db.$transaction([
      db.question.createMany({ data: out.accepted.map((q, i) => ({ id: ids[i], quizId, prompt: q.prompt, explanation: q.explanation, sourceExcerpt: q.sourceExcerpt, difficulty, position: base + i, origin: "AI" as const })) }),
      db.option.createMany({ data: out.accepted.flatMap((q, i) => q.options.map((o, position) => ({ questionId: ids[i], text: o.text, isCorrect: o.isCorrect, position }))) }),
    ]);
    await finish(runId, {
      status: out.accepted.length > 0 ? "SUCCEEDED" : "REJECTED",
      acceptedCount: out.accepted.length,
      rejectedCount: out.rejectedCount,
      details: details(out),
      failureReason: out.accepted.length > 0 ? undefined : "None of the generated questions passed verification. Nothing was added.",
    });
  } catch (error) {
    await fail(runId, error);
  }
}

export type RegenResult = { ok: true } | { ok: false; status: number; message: string };

/**
 * Replaces ONE question with a fresh AI question. Allowed only for an unedited, AI-written question that is not approved:
 * the guard is part of the write, so approved or hand-edited work can never be overwritten.
 */
export async function regenerateQuestion(user: UserWithRole, questionId: string, call = callGemini): Promise<RegenResult> {
  const q = await db.question.findFirst({ where: { id: questionId, quiz: { course: { instructorId: user.id }, ...EDITABLE_QUIZ } }, select: { id: true, quizId: true, difficulty: true, status: true, origin: true, editedAt: true } });
  if (!q) return { ok: false, status: 404, message: "That question no longer exists." };
  if (q.status === "APPROVED" || q.editedAt || q.origin !== "AI") return { ok: false, status: 409, message: "Only untouched AI questions that are not approved can be regenerated." };

  const started = await startRun(user, q.quizId, 1, q.difficulty);
  if (!started.ok) return started;
  try {
    const { materials, existing } = await loadSources(q.quizId);
    // Ask for a few candidates and keep the first that verifies: one candidate often collides with an existing question.
    const out = await generateQuestions({ call, materials, count: 3, difficulty: q.difficulty, existingPrompts: existing, onModel: recordModel(started.runId) });
    const fresh = out.accepted[0];
    if (!fresh) {
      await finish(started.runId, { status: "REJECTED", rejectedCount: out.rejectedCount, details: details(out), failureReason: "The new question did not pass verification." });
      return { ok: false, status: 422, message: "The new question did not pass verification, so the original was kept. Try again." };
    }
    const replaced = await db.$transaction(async (tx) => {
      const { count } = await tx.question.updateMany({
        where: { id: q.id, status: { in: ["PENDING", "REJECTED"] }, editedAt: null, origin: "AI", quiz: { course: { instructorId: user.id }, ...EDITABLE_QUIZ } },
        data: { prompt: fresh.prompt, explanation: fresh.explanation, sourceExcerpt: fresh.sourceExcerpt, status: "PENDING" },
      });
      if (count === 0) return false;
      await tx.option.deleteMany({ where: { questionId: q.id } });
      await tx.option.createMany({ data: fresh.options.map((o, position) => ({ questionId: q.id, text: o.text, isCorrect: o.isCorrect, position })) });
      return true;
    }, { timeout: 20_000 });
    await finish(started.runId, { status: replaced ? "SUCCEEDED" : "REJECTED", acceptedCount: replaced ? 1 : 0, rejectedCount: out.rejectedCount, details: details(out) });
    return replaced ? { ok: true } : { ok: false, status: 409, message: "This question changed while it was being regenerated, so it was left as it is." };
  } catch (error) {
    await fail(started.runId, error);
    return { ok: false, status: 502, message: error instanceof GenerationError ? error.message : "Something went wrong while generating. The original question was kept." };
  }
}
