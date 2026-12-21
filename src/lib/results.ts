import "server-only";
import { finalizeOverdueFor } from "@/lib/attempts";
import { db } from "@/lib/db";

/** Only finished attempts count; in-progress ones never do. */
const FINISHED = { status: { in: ["SUBMITTED", "EXPIRED"] as ("SUBMITTED" | "EXPIRED")[] }, score: { not: null } };

type Row = { quizId: string; userId: string; score: number | null; totalQuestions: number };
function stats(rows: Row[], pass: number) {
  const pcts = rows.filter((r) => r.totalQuestions > 0).map((r) => ((r.score ?? 0) / r.totalQuestions) * 100);
  const n = pcts.length;
  return {
    attempts: rows.length,
    students: new Set(rows.map((r) => r.userId)).size,
    averagePct: n ? Math.round(pcts.reduce((a, b) => a + b, 0) / n) : null,
    passRatePct: n ? Math.round((pcts.filter((p) => p >= pass).length / n) * 100) : null,
  };
}

export async function quizResults(quizId: string) {
  await finalizeOverdueFor({ quizId });
  const [quiz, rows, answers] = await Promise.all([
    db.quiz.findUniqueOrThrow({ where: { id: quizId }, select: { passPercentage: true } }),
    db.attempt.findMany({ where: { quizId, ...FINISHED }, select: { quizId: true, userId: true, score: true, totalQuestions: true } }),
    db.attemptAnswer.groupBy({ by: ["questionId", "isCorrect"], where: { attempt: { quizId, ...FINISHED } }, _count: { _all: true } }),
  ]);
  const per = new Map<string, { correct: number; total: number }>();
  for (const a of answers) {
    const p = per.get(a.questionId) ?? { correct: 0, total: 0 };
    p.total += a._count._all;
    if (a.isCorrect) p.correct += a._count._all;
    per.set(a.questionId, p);
  }
  const worst = [...per].map(([id, p]) => ({ id, answered: p.total, correctPct: Math.round((p.correct / p.total) * 100) })).sort((a, b) => a.correctPct - b.correctPct || b.answered - a.answered).slice(0, 5);
  const prompts = await db.question.findMany({ where: { id: { in: worst.map((w) => w.id) } }, select: { id: true, prompt: true } });
  const hardest = worst.map((w) => ({ prompt: prompts.find((q) => q.id === w.id)?.prompt ?? "", correctPct: w.correctPct, answered: w.answered }));
  return { ...stats(rows, quiz.passPercentage), hardest };
}

export async function courseActivity(courseId: string) {
  await finalizeOverdueFor({ quiz: { courseId } });
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [enrolled, quizzes, rows, recent] = await Promise.all([
    db.enrollment.count({ where: { courseId } }),
    db.quiz.findMany({ where: { courseId }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, status: true, passPercentage: true } }),
    db.attempt.findMany({ where: { quiz: { courseId }, ...FINISHED }, select: { quizId: true, userId: true, score: true, totalQuestions: true } }),
    db.attempt.count({ where: { quiz: { courseId }, startedAt: { gte: since } } }),
  ]);
  return {
    enrolled,
    attemptsLast7Days: recent,
    quizzes: quizzes.map((q) => ({ id: q.id, title: q.title, status: q.status, ...stats(rows.filter((r) => r.quizId === q.id), q.passPercentage) })),
  };
}
