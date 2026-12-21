import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { buildLayout, GRACE_MS, onTime, passed, percent, validateAnswers, type Layout } from "@/lib/attempt-rules";

/**
 * Attempt lifecycle (all server-side, every function takes the student's id and scopes by it):
 * start (shuffled layout + server deadline, one IN_PROGRESS per student/quiz via a partial unique index)
 * → saveAnswer (autosave, locked against a concurrent submit with FOR SHARE) → finalizeAttempt (SUBMITTED on time,
 * EXPIRED after the grace period, graded from the DB's isCorrect, never from the client) → locked forever.
 */
export const FINAL = ["SUBMITTED", "EXPIRED"] as const;

/** Quiz a student may start: PUBLISHED quiz in a PUBLISHED course they are enrolled in. */
export const eligibleQuiz = (userId: string, quizId: string) =>
  db.quiz.findFirst({
    where: { id: quizId, status: "PUBLISHED", course: { status: "PUBLISHED", enrollments: { some: { userId } } } },
    select: { id: true, courseId: true, title: true, description: true, durationMinutes: true, passPercentage: true, questionsPerAttempt: true },
  });

/** Quiz a student may see: enrolled, course published, and the quiz is published OR they already have attempts (to keep their results). */
export const visibleQuiz = (userId: string, courseId: string, quizId: string) =>
  db.quiz.findFirst({
    where: { id: quizId, courseId, course: { status: "PUBLISHED", enrollments: { some: { userId } } }, OR: [{ status: "PUBLISHED" }, { attempts: { some: { userId } } }] },
    select: { id: true, courseId: true, title: true, description: true, status: true, durationMinutes: true, passPercentage: true, questionsPerAttempt: true },
  });

export type Fail = { ok: false; error: string; closed?: boolean };

export async function startAttempt(userId: string, quizId: string): Promise<{ ok: true; attemptId: string } | Fail> {
  const quiz = await eligibleQuiz(userId, quizId);
  if (!quiz) return { ok: false, error: "This quiz isn’t available to you." };
  await finalizeOverdue(userId, quiz.id);
  const current = () => db.attempt.findFirst({ where: { quizId, userId, status: "IN_PROGRESS" }, select: { id: true } });
  const existing = await current();
  if (existing) return { ok: true, attemptId: existing.id };

  const questions = await db.question.findMany({ where: { quizId, status: "APPROVED" }, select: { id: true, options: { select: { id: true } } } });
  if (questions.length === 0) return { ok: false, error: "This quiz has no questions yet." };
  const layout = buildLayout(questions.map((q) => ({ id: q.id, optionIds: q.options.map((o) => o.id) })), quiz.questionsPerAttempt, randomInt);
  try {
    const a = await db.attempt.create({
      data: { quizId, userId, expiresAt: new Date(Date.now() + quiz.durationMinutes * 60_000), totalQuestions: layout.length, layout },
      select: { id: true },
    });
    return { ok: true, attemptId: a.id };
  } catch (error) {
    const raced = await current(); // lost the race with another tab: same attempt
    if (raced) return { ok: true, attemptId: raced.id };
    throw error;
  }
}

/** Autosave. Locked against a concurrent submit: FOR SHARE blocks (or is blocked by) the submit's status UPDATE. */
export async function saveAnswer(userId: string, attemptId: string, questionId: string, optionId: string): Promise<{ ok: true } | Fail> {
  const attempt = await db.attempt.findFirst({ where: { id: attemptId, userId }, select: { id: true, status: true, expiresAt: true, layout: true } });
  if (!attempt) return { ok: false, error: "That attempt no longer exists." };
  if (attempt.status !== "IN_PROGRESS") return { ok: false, error: "This attempt is already finished.", closed: true };
  if (!onTime(Date.now(), attempt.expiresAt.getTime())) return { ok: false, error: "Time is up.", closed: true };
  if (!validateAnswers(attempt.layout as Layout, { [questionId]: optionId })) return { ok: false, error: "That answer isn’t valid for this question." };
  const saved = await db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Attempt" WHERE "id" = ${attemptId} AND "userId" = ${userId} AND "status" = 'IN_PROGRESS' FOR SHARE`;
    if (rows.length === 0) return false;
    await tx.attemptAnswer.upsert({
      where: { attemptId_questionId: { attemptId, questionId } },
      create: { id: randomUUID(), attemptId, questionId, selectedOptionId: optionId, isCorrect: false },
      update: { selectedOptionId: optionId, answeredAt: new Date() },
    });
    return true;
  }, { timeout: 15_000 });
  return saved ? { ok: true } : { ok: false, error: "This attempt is already finished.", closed: true };
}

/**
 * Closes and grades an attempt exactly once. Inside one transaction: claim (UPDATE … WHERE status = IN_PROGRESS, so a double
 * submit or a race matches 0 rows), merge client answers (only when on time and valid), grade from Option.isCorrect, score.
 * Late (past deadline + grace) → status EXPIRED, graded from the answers saved so far; client answers are ignored.
 */
export async function finalizeAttempt(userId: string, attemptId: string, clientAnswers?: Record<string, string | null>): Promise<{ ok: true; status: "SUBMITTED" | "EXPIRED"; already: boolean } | Fail> {
  const attempt = await db.attempt.findFirst({ where: { id: attemptId, userId }, select: { status: true, expiresAt: true, layout: true } });
  if (!attempt) return { ok: false, error: "That attempt no longer exists." };
  if (attempt.status !== "IN_PROGRESS") return { ok: true, status: attempt.status === "EXPIRED" ? "EXPIRED" : "SUBMITTED", already: true };
  const layout = attempt.layout as Layout;
  const timely = onTime(Date.now(), attempt.expiresAt.getTime());
  if (clientAnswers && timely && !validateAnswers(layout, clientAnswers)) return { ok: false, error: "Some answers were not valid for this quiz." };
  const status = timely ? "SUBMITTED" : "EXPIRED";

  const claimed = await db.$transaction(async (tx) => {
    const { count } = await tx.attempt.updateMany({ where: { id: attemptId, userId, status: "IN_PROGRESS" }, data: { status, submittedAt: new Date() } });
    if (count === 0) return false;
    const saved = await tx.attemptAnswer.findMany({ where: { attemptId }, select: { questionId: true, selectedOptionId: true } });
    const chosen = new Map<string, string | null>(saved.map((a) => [a.questionId, a.selectedOptionId]));
    if (clientAnswers && timely) for (const [q, o] of Object.entries(clientAnswers)) chosen.set(q, o);
    const picked = [...chosen.values()].filter((v): v is string => !!v);
    const correct = new Set((await tx.option.findMany({ where: { id: { in: picked }, isCorrect: true }, select: { id: true } })).map((o) => o.id));
    const rows = layout.map((l) => {
      const sel = chosen.get(l.questionId) ?? null;
      return { id: randomUUID(), attemptId, questionId: l.questionId, selectedOptionId: sel, isCorrect: !!sel && correct.has(sel) };
    });
    await tx.attemptAnswer.deleteMany({ where: { attemptId } });
    await tx.attemptAnswer.createMany({ data: rows });
    await tx.attempt.update({ where: { id: attemptId }, data: { score: rows.filter((r) => r.isCorrect).length } });
    return true;
  }, { timeout: 20_000 });
  return { ok: true, status, already: !claimed };
}

/** Attempts whose deadline + grace has passed are closed lazily on the next visit (no cron needed). */
export async function finalizeOverdue(userId: string, quizId?: string) {
  const overdue = await db.attempt.findMany({ where: { userId, status: "IN_PROGRESS", ...(quizId && { quizId }), expiresAt: { lt: new Date(Date.now() - GRACE_MS) } }, select: { id: true }, take: 10 });
  for (const a of overdue) await finalizeAttempt(userId, a.id);
}

/** Same lazy close for instructor views: any student's overdue attempt in this quiz/course is finalised before statistics are read (bounded per read, no cron). */
export async function finalizeOverdueFor(where: { quizId: string } | { quiz: { courseId: string } }) {
  const overdue = await db.attempt.findMany({ where: { ...where, status: "IN_PROGRESS", expiresAt: { lt: new Date(Date.now() - GRACE_MS) } }, select: { id: true, userId: true }, take: 25 });
  for (const a of overdue) await finalizeAttempt(a.userId, a.id);
}

/** Player data: question text and option text in the attempt's stored order. NEVER isCorrect, explanation or source quote. */
export async function loadPlayer(userId: string, attemptId: string) {
  const attempt = await db.attempt.findFirst({ where: { id: attemptId, userId }, select: { id: true, quizId: true, status: true, expiresAt: true, layout: true, quiz: { select: { title: true, courseId: true } } } });
  if (!attempt) return null;
  const layout = attempt.layout as Layout;
  if (attempt.status !== "IN_PROGRESS" || !onTime(Date.now(), attempt.expiresAt.getTime())) {
    if (attempt.status === "IN_PROGRESS") await finalizeAttempt(userId, attemptId);
    return { done: true as const, quizId: attempt.quizId, courseId: attempt.quiz.courseId };
  }
  const [qs, saved] = await Promise.all([
    db.question.findMany({ where: { id: { in: layout.map((l) => l.questionId) } }, select: { id: true, prompt: true, options: { select: { id: true, text: true } } } }),
    db.attemptAnswer.findMany({ where: { attemptId }, select: { questionId: true, selectedOptionId: true } }),
  ]);
  const byId = new Map(qs.map((q) => [q.id, q]));
  const questions = layout.map((l) => {
    const q = byId.get(l.questionId)!;
    const opts = new Map(q.options.map((o) => [o.id, o.text]));
    return { id: q.id, prompt: q.prompt, options: l.optionIds.map((id) => ({ id, text: opts.get(id) ?? "" })) };
  });
  const answers: Record<string, string> = {};
  for (const s of saved) if (s.selectedOptionId) answers[s.questionId] = s.selectedOptionId;
  return { done: false as const, quizId: attempt.quizId, courseId: attempt.quiz.courseId, title: attempt.quiz.title, expiresAt: attempt.expiresAt.getTime(), serverNow: Date.now(), questions, answers };
}

/** Review data (answers, explanations, quotes) only for the student's OWN finished attempt. */
export async function loadResult(userId: string, attemptId: string) {
  const attempt = await db.attempt.findFirst({
    where: { id: attemptId, userId, status: { in: [...FINAL] } },
    select: { id: true, quizId: true, status: true, score: true, totalQuestions: true, startedAt: true, submittedAt: true, layout: true, quiz: { select: { title: true, courseId: true, passPercentage: true, status: true } } },
  });
  if (!attempt || attempt.score === null) return null;
  const layout = attempt.layout as Layout;
  const [qs, answers] = await Promise.all([
    db.question.findMany({ where: { id: { in: layout.map((l) => l.questionId) } }, select: { id: true, prompt: true, explanation: true, sourceExcerpt: true, options: { select: { id: true, text: true, isCorrect: true } } } }),
    db.attemptAnswer.findMany({ where: { attemptId }, select: { questionId: true, selectedOptionId: true } }),
  ]);
  const chosen = new Map(answers.map((a) => [a.questionId, a.selectedOptionId]));
  const byId = new Map(qs.map((q) => [q.id, q]));
  const review = layout.map((l, i) => {
    const q = byId.get(l.questionId)!;
    const opts = new Map(q.options.map((o) => [o.id, o]));
    const selected = chosen.get(q.id) ?? null;
    return {
      n: i + 1, prompt: q.prompt, explanation: q.explanation, sourceExcerpt: q.sourceExcerpt, selected,
      options: l.optionIds.map((id) => ({ id, text: opts.get(id)?.text ?? "", correct: !!opts.get(id)?.isCorrect })),
      correct: !!selected && !!opts.get(selected)?.isCorrect,
    };
  });
  const { score, totalQuestions: total } = attempt;
  return { attempt, review, score, total, pct: percent(score, total), passed: passed(score, total, attempt.quiz.passPercentage) };
}

export type AttemptRow = { id: string; status: "SUBMITTED" | "EXPIRED"; score: number; total: number; pct: number; passed: boolean; at: Date };

/** Finished attempts of one student for one quiz, newest first, with best and latest. */
export async function quizHistory(userId: string, quizId: string, passPercentage: number) {
  const rows = await db.attempt.findMany({ where: { userId, quizId, status: { in: [...FINAL] }, score: { not: null } }, orderBy: { startedAt: "desc" }, select: { id: true, status: true, score: true, totalQuestions: true, submittedAt: true, startedAt: true } });
  const attempts: AttemptRow[] = rows.map((r) => ({ id: r.id, status: r.status as "SUBMITTED" | "EXPIRED", score: r.score!, total: r.totalQuestions, pct: percent(r.score!, r.totalQuestions), passed: passed(r.score!, r.totalQuestions, passPercentage), at: r.submittedAt ?? r.startedAt }));
  const best = attempts.reduce<AttemptRow | null>((b, a) => (!b || a.pct > b.pct ? a : b), null);
  return { attempts, best, latest: attempts[0] ?? null };
}

/** Per-course student progress: published quizzes, attempts, best/latest score, pass state. */
export async function studentProgress(userId: string) {
  await finalizeOverdue(userId);
  const [enrolments, attempts] = await Promise.all([
    db.enrollment.findMany({
      where: { userId, course: { status: "PUBLISHED" } }, orderBy: { enrolledAt: "desc" },
      select: { course: { select: { id: true, title: true, quizzes: { where: { status: "PUBLISHED" }, orderBy: { publishedAt: "asc" }, select: { id: true, title: true, passPercentage: true } } } } },
    }),
    db.attempt.findMany({ where: { userId, status: { in: [...FINAL] }, score: { not: null } }, orderBy: { startedAt: "desc" }, select: { quizId: true, score: true, totalQuestions: true } }),
  ]);
  const courses = enrolments.map(({ course }) => {
    const quizzes = course.quizzes.map((q) => {
      const mine = attempts.filter((a) => a.quizId === q.id).map((a) => percent(a.score!, a.totalQuestions));
      const best = mine.length ? Math.max(...mine) : null;
      return { id: q.id, title: q.title, attempts: mine.length, best, latest: mine[0] ?? null, passed: best !== null && best >= q.passPercentage };
    });
    const taken = quizzes.filter((q) => q.attempts > 0);
    return {
      id: course.id, title: course.title, quizzes, total: quizzes.length, completed: taken.length, passed: quizzes.filter((q) => q.passed).length,
      attempts: quizzes.reduce((n, q) => n + q.attempts, 0),
      average: taken.length ? Math.round(taken.reduce((s, q) => s + (q.best ?? 0), 0) / taken.length) : null,
    };
  });
  const pcts = attempts.map((a) => percent(a.score!, a.totalQuestions));
  return { courses, attempts: attempts.length, completedQuizzes: new Set(attempts.map((a) => a.quizId)).size, average: pcts.length ? Math.round(pcts.reduce((s, p) => s + p, 0) / pcts.length) : null };
}
