import type { Metadata } from "next";
import Link from "next/link";
import { DitherRing } from "@/components/dither/dither";
import { notFound } from "next/navigation";
import { CircleCheck, CircleX, Minus } from "lucide-react";
import { StartQuizButton } from "@/components/student/start-quiz-button";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth";
import { loadResult } from "@/lib/attempts";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Quiz result" };
const LETTERS = ["A", "B", "C", "D", "E", "F"];

export default async function ResultPage({ params }: PageProps<"/student/courses/[courseId]/quizzes/[quizId]/results/[attemptId]">) {
  const { courseId, quizId, attemptId } = await params;
  const user = await requireRole("STUDENT");
  const r = await loadResult(user.id, attemptId);
  if (!r || r.attempt.quizId !== quizId || r.attempt.quiz.courseId !== courseId) notFound();
  const unanswered = r.review.filter((q) => !q.selected).length;

  return (
    <>
      <header className="mb-10 max-w-3xl">
        <Link href={`/student/courses/${courseId}/quizzes/${quizId}`} className="text-sm text-ink-soft hover:text-ink">← {r.attempt.quiz.title}</Link>
        <p className="eyebrow mt-4">{r.attempt.status === "EXPIRED" ? "Timed out · result" : "Result"}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-4">
          <DitherRing value={r.pct} tone={r.passed ? "moss" : "vermilion"}>
            <span className="rounded-sm bg-paper px-1.5 py-0.5 font-display text-3xl leading-none tabular-nums">{r.pct}%</span>
          </DitherRing>
          <h1 className="font-display text-display leading-none tabular-nums">{r.score}<span className="text-ink-soft">/{r.total}</span></h1>
          <Badge variant="secondary" className={cn(r.passed ? "text-moss" : "text-vermilion")}>{r.passed ? "Passed" : "Not passed"}</Badge>
        </div>
        <p className="mt-3 text-sm text-ink-soft">Pass mark {r.attempt.quiz.passPercentage}%. {r.attempt.status === "EXPIRED" ? "Time ran out, so this was graded from the answers saved before the deadline. " : ""}{unanswered > 0 && `${unanswered} unanswered.`}</p>
        {r.attempt.quiz.status === "PUBLISHED" && <div className="mt-6"><StartQuizButton courseId={courseId} quizId={quizId} label="Retake quiz" variant="outline" /></div>}
      </header>

      <h2 className="mb-4 text-h3">Review</h2>
      <ol className="space-y-4">
        {r.review.map((q) => (
          <li key={q.n} className="rounded-xl border border-rule bg-card">
            <div className="p-5 sm:p-6">
              <p className="flex items-center gap-2 text-sm font-medium">
                {q.correct ? <CircleCheck className="size-4 text-moss" aria-hidden /> : q.selected ? <CircleX className="size-4 text-vermilion" aria-hidden /> : <Minus className="size-4 text-ink-soft" aria-hidden />}
                <span className="eyebrow">Question {q.n}</span>
                <span className={q.correct ? "text-moss" : q.selected ? "text-vermilion" : "text-ink-soft"}>{q.correct ? "Correct" : q.selected ? "Incorrect" : "Not answered"}</span>
              </p>
              <h3 className="mt-2 !font-sans text-base font-medium leading-snug">{q.prompt}</h3>
              <ol className="mt-4 space-y-2">
                {q.options.map((o, i) => (
                  <li key={o.id} className={cn("flex items-start gap-3 rounded-lg border px-3 py-2.5 text-sm", o.correct ? "border-moss/50 bg-moss/5" : o.id === q.selected ? "border-vermilion/50 bg-vermilion/5" : "border-rule")}>
                    <span className="mt-px w-4 shrink-0 text-xs font-medium">{LETTERS[i]}</span>
                    <span className="min-w-0 flex-1">{o.text}</span>
                    {o.correct && <span className="shrink-0 text-xs font-medium text-moss">Correct answer</span>}
                    {o.id === q.selected && !o.correct && <span className="shrink-0 text-xs font-medium text-vermilion">Your answer</span>}
                    {o.id === q.selected && o.correct && <span className="shrink-0 text-xs text-ink-soft">· your answer</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft"><span className="font-medium text-ink">Why: </span>{q.explanation}</p>
              {q.sourceExcerpt && <blockquote className="mt-3 border-l-2 border-vermilion pl-3 text-sm leading-relaxed text-ink-soft"><span className="eyebrow block">From the material</span>{q.sourceExcerpt}</blockquote>}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
