import type { Metadata } from "next";
import Link from "next/link";
import { StatCard } from "@/components/app/stat-card";
import { requireOwnedQuiz } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { quizResults } from "@/lib/results";

export const metadata: Metadata = { title: "Quiz results" };

export default async function QuizResults({ params }: PageProps<"/instructor/courses/[courseId]/quizzes/[quizId]/results">) {
  const { courseId, quizId } = await params;
  const user = await requireRole("INSTRUCTOR");
  const quiz = await requireOwnedQuiz(user, courseId, quizId);
  const r = await quizResults(quizId);
  const pct = (n: number | null) => (n === null ? "—" : `${n}%`);

  return (
    <>
      <header className="mb-8 max-w-3xl">
        <Link href={`/instructor/courses/${courseId}/quizzes/${quizId}`} className="text-sm text-ink-soft hover:text-ink">← Review board</Link>
        <p className="eyebrow mt-4">Results</p>
        <h1 className="mt-3 text-h1">{quiz.title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">Finished attempts only. Pass mark is {quiz.passPercentage}%.</p>
      </header>
      {r.attempts === 0 ? (
        <section className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 sm:p-9">
          <h2 className="text-h3">No attempts yet.</h2>
          <p className="mt-2 max-w-xl leading-relaxed text-ink-soft">{quiz.status === "PUBLISHED" ? "The quiz is live. Scores, pass rate and the questions students find hardest will appear here once someone submits." : "This quiz is still a draft, so students can’t see it. Publish it and results will appear here after students submit."}</p>
        </section>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Attempts" value={r.attempts} hint="Submitted or timed-out attempts." />
            <StatCard label="Students" value={r.students} hint="Distinct students who finished." />
            <StatCard label="Average score" value={pct(r.averagePct)} hint="Mean over all finished attempts." />
            <StatCard label="Pass rate" value={pct(r.passRatePct)} hint={`Attempts at or above ${quiz.passPercentage}%.`} />
          </dl>
          <section className="mt-10" aria-labelledby="hard">
            <h2 id="hard" className="mb-3 text-h3">Hardest questions</h2>
            <ol className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
              {r.hardest.map((h, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-6 gap-y-1 p-4 sm:p-5">
                  <p className="min-w-0 flex-1 basis-64 text-sm leading-relaxed">{h.prompt}</p>
                  <p className="text-xs text-ink-soft"><span className="text-base font-medium text-ink">{h.correctPct}%</span> correct · {h.answered} {h.answered === 1 ? "answer" : "answers"}</p>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </>
  );
}
