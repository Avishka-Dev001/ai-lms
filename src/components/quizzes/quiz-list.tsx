import { DitherArt } from "@/components/dither/dither";
import Link from "next/link";
import { LoaderCircle, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export type QuizRow = { id: string; title: string; published: boolean; materialCount: number; pending: number; approved: number; rejected: number; running: boolean; createdAt: Date };

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function QuizList({ courseId, quizzes, readyCount }: { courseId: string; quizzes: QuizRow[]; readyCount: number }) {
  const base = `/instructor/courses/${courseId}`;
  const newQuiz = readyCount > 0 ? (
    <Link href={`${base}/quizzes/new`} className={buttonVariants({ size: "lg", className: "h-10 gap-1.5 px-4 text-sm" })}>
      <Plus className="size-4" aria-hidden />
      New quiz
    </Link>
  ) : (
    <Link href={`${base}?tab=materials`} className={buttonVariants({ variant: "outline", size: "lg", className: "h-10 px-4 text-sm" })}>Go to materials</Link>
  );

  if (quizzes.length === 0) {
    return (
      <section className="fade-up rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 sm:p-9">
        <DitherArt variant="quiz" className="mb-4 h-14 w-[4.5rem]" />
        <p className="eyebrow text-vermilion">Quizzes</p>
        <h2 className="mt-3 text-h2">No quizzes yet.</h2>
        <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
          {readyCount > 0
            ? `You have ${readyCount} ${readyCount === 1 ? "file" : "files"} ready. Pick some, choose how many questions and how hard, and the AI drafts them for you. Every question waits in a review queue until you approve it.`
            : "A quiz is built from your files. Upload one and wait until it is marked Ready, then come back here to draft questions from it."}
        </p>
        <ol className="mt-6 grid gap-px overflow-hidden rounded-lg border border-rule bg-rule md:grid-cols-3">
          {[
            ["Choose material", "Select one or more ready files. Questions come only from them."],
            ["Generate & verify", "Each question must quote your material word for word, or it is dropped."],
            ["Review & approve", "Edit, approve or reject every question. Nothing goes live without you."],
          ].map(([t, b], i) => (
            <li key={t} className="bg-paper p-5">
              <span className="font-display text-3xl text-vermilion">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-2 !font-sans text-sm font-medium">{t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{b}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6">{newQuiz}</div>
      </section>
    );
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-h3">Your quizzes</h2>
        {newQuiz}
      </div>
      <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
        {quizzes.map((q) => (
          <li key={q.id}>
            <Link href={`${base}/quizzes/${q.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4 outline-none transition-colors hover:bg-paper-deep/60 focus-visible:bg-paper-deep/60 focus-visible:ring-2 focus-visible:ring-ring/60 sm:p-5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate font-medium">{q.title}</p>
                <p className="mt-1 text-xs text-ink-soft">
                  {q.materialCount} {q.materialCount === 1 ? "file" : "files"} · created {dateFmt.format(q.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {q.running && (
                  <span className="inline-flex items-center gap-1 font-medium text-ink-soft">
                    <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                    Generating
                  </span>
                )}
                <Badge variant="secondary">{q.published ? "Published" : "Draft"}</Badge>
                <span className={q.pending > 0 ? "font-medium text-vermilion" : "text-ink-soft"}>{q.pending} to review</span>
                <span className="text-moss">{q.approved} approved</span>
                {q.rejected > 0 && <span className="text-ink-soft">{q.rejected} rejected</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
