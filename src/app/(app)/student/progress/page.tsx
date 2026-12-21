import { DitherProgress } from "@/components/dither/dither";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { studentProgress } from "@/lib/attempts";

export const metadata: Metadata = { title: "Progress" };

export default async function Progress() {
  const user = await requireRole("STUDENT");
  const p = await studentProgress(user.id);
  return (
    <>
      <PageHeader eyebrow="Progress" title="How you’re doing." lead="Attempts, best scores and pass status for every quiz in your courses." />
      <dl className="mb-10 grid grid-cols-3 gap-4">
        <StatCard label="Attempts" value={p.attempts} hint="Finished attempts." />
        <StatCard label="Quizzes taken" value={p.completedQuizzes} hint="Different quizzes you’ve completed." />
        <StatCard label="Average" value={p.average === null ? "—" : `${p.average}%`} hint="Mean over all attempts." />
      </dl>
      {p.courses.length === 0 ? (
        <>
          <EmptyState art="chart" eyebrow="Nothing to track yet" title="Progress starts with a course." body="Once you enrol and take a quiz, each course shows its quizzes here with your best and latest scores." steps={[{ title: "Enrol", body: "Pick a published course." }, { title: "Take a quiz", body: "Timed, shuffled, graded by the server." }, { title: "Review", body: "See every answer explained." }]} />
          <Link href="/student/courses" className={buttonVariants({ size: "lg", className: "mt-6 h-10 px-5 text-sm" })}>Browse the catalogue</Link>
        </>
      ) : (
        <div className="space-y-8">
          {p.courses.map((c) => (
            <section key={c.id} aria-labelledby={`c-${c.id}`}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id={`c-${c.id}`} className="text-h3"><Link href={`/student/courses/${c.id}`} className="hover:underline">{c.title}</Link></h2>
                <DitherProgress className="my-2 max-w-xs" tone="moss" value={c.total ? (c.completed / c.total) * 100 : 0} label={`${c.completed} of ${c.total} quizzes taken`} />
                <p className="text-sm text-ink-soft">{c.completed}/{c.total} quizzes taken · {c.passed} passed{c.average !== null && ` · average best ${c.average}%`}</p>
              </div>
              {c.quizzes.length === 0 ? <p className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-5 text-sm text-ink-soft">No quizzes published in this course yet.</p> : (
                <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
                  {c.quizzes.map((q) => (
                    <li key={q.id}>
                      <Link href={`/student/courses/${c.id}/quizzes/${q.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 p-4 outline-none hover:bg-paper-deep/60 focus-visible:ring-2 focus-visible:ring-ring/60 sm:p-5">
                        <span className="min-w-0 flex-1 basis-44 font-medium">{q.title}</span>
                        <span className="text-xs text-ink-soft tabular-nums">{q.attempts} {q.attempts === 1 ? "attempt" : "attempts"}</span>
                        <span className="text-sm tabular-nums">Best {q.best === null ? "—" : `${q.best}%`} · Latest {q.latest === null ? "—" : `${q.latest}%`}</span>
                        {q.attempts > 0 ? <Badge variant="secondary" className={q.passed ? "text-moss" : "text-vermilion"}>{q.passed ? "Passed" : "Not passed"}</Badge> : <Badge variant="outline">Not started</Badge>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
