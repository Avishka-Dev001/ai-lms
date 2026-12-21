import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StartQuizButton } from "@/components/student/start-quiz-button";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth";
import { finalizeOverdue, quizHistory, visibleQuiz } from "@/lib/attempts";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Quiz" };
const minutesLeft = (at: Date) => Math.max(0, Math.ceil((at.getTime() - Date.now()) / 60_000));
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function QuizIntro({ params }: PageProps<"/student/courses/[courseId]/quizzes/[quizId]">) {
  const { courseId, quizId } = await params;
  const user = await requireRole("STUDENT");
  await finalizeOverdue(user.id, quizId);
  const quiz = await visibleQuiz(user.id, courseId, quizId);
  if (!quiz) notFound();
  const [approved, history, running] = await Promise.all([
    db.question.count({ where: { quizId, status: "APPROVED" } }),
    quizHistory(user.id, quizId, quiz.passPercentage),
    db.attempt.findFirst({ where: { userId: user.id, quizId, status: "IN_PROGRESS" }, select: { id: true, expiresAt: true } }),
  ]);
  const count = quiz.questionsPerAttempt ? Math.min(quiz.questionsPerAttempt, approved) : approved;
  const live = quiz.status === "PUBLISHED";
  const minsLeft = running ? minutesLeft(running.expiresAt) : 0;

  return (
    <>
      <header className="mb-10 max-w-3xl">
        <Link href={`/student/courses/${courseId}`} className="text-sm text-ink-soft hover:text-ink">← Course</Link>
        <p className="eyebrow mt-4">Quiz</p>
        <h1 className="mt-3 text-h1">{quiz.title}</h1>
        {quiz.description && <p className="mt-3 leading-relaxed text-ink-soft">{quiz.description}</p>}
      </header>

      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="rules">
            <h2 id="rules" className="text-h3">Before you start</h2>
            <ul className="mt-4 divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card text-sm leading-relaxed">
              {[
                `${count} multiple-choice ${count === 1 ? "question" : "questions"}, one correct answer each. Order of questions and options is shuffled for every attempt.`,
                `You have ${quiz.durationMinutes} minutes. The clock runs on our server, so refreshing or closing the tab does not pause it.`,
                "Your answers save automatically as you go. If you lose connection or close the tab, come back and resume the same attempt before time runs out.",
                "When time runs out the quiz is submitted for you with the answers you gave.",
                `Pass mark: ${quiz.passPercentage}%. You can retake the quiz; your best and latest scores are both kept.`,
                "Correct answers and explanations appear after you submit, not before.",
              ].map((t) => <li key={t} className="px-4 py-3 sm:px-5">{t}</li>)}
            </ul>
            <div className="mt-6">
              {!live ? (
                <p className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-5 text-sm text-ink-soft">This quiz is no longer open. Your earlier results stay available below.</p>
              ) : running ? (
                <div className="space-y-2">
                  <p className="text-sm text-vermilion">You have an attempt in progress, about {minsLeft} {minsLeft === 1 ? "minute" : "minutes"} left.</p>
                  <StartQuizButton courseId={courseId} quizId={quizId} label="Resume attempt" />
                </div>
              ) : (
                <StartQuizButton courseId={courseId} quizId={quizId} label={history.attempts.length ? "Retake quiz" : "Start quiz"} />
              )}
            </div>
          </section>

          <section aria-labelledby="hist">
            <h2 id="hist" className="mb-3 text-h3">Your attempts</h2>
            {history.attempts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 text-sm text-ink-soft">You haven’t completed this quiz yet. Finished attempts appear here with their scores, and each one opens a full review.</p>
            ) : (
              <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
                {history.attempts.map((a) => (
                  <li key={a.id}>
                    <Link href={`/student/courses/${courseId}/quizzes/${quizId}/results/${a.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 outline-none hover:bg-paper-deep/60 focus-visible:ring-2 focus-visible:ring-ring/60 sm:p-5">
                      <span className="min-w-0 flex-1 basis-40 text-sm text-ink-soft">{dateFmt.format(a.at)}{a.status === "EXPIRED" && " · timed out"}</span>
                      <span className="font-medium tabular-nums">{a.score}/{a.total} · {a.pct}%</span>
                      <Badge variant="secondary" className={a.passed ? "text-moss" : "text-vermilion"}>{a.passed ? "Passed" : "Not passed"}</Badge>
                      {history.best?.id === a.id && <span className="text-xs font-medium">Best</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <dl className="grid grid-cols-2 gap-3 self-start lg:grid-cols-1 lg:gap-4">
          {[
            ["Questions", count], ["Time limit", `${quiz.durationMinutes} min`], ["Pass mark", `${quiz.passPercentage}%`],
            ["Best score", history.best ? `${history.best.pct}%` : "—"], ["Latest score", history.latest ? `${history.latest.pct}%` : "—"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl border border-rule bg-card p-4">
              <dt className="eyebrow">{l}</dt>
              <dd className="mt-2 font-display text-4xl leading-none tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
