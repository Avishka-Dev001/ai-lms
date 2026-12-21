import type { Metadata } from "next";
import Link from "next/link";
import { AddQuestion } from "@/components/quizzes/add-question";
import { DeleteQuiz } from "@/components/quizzes/delete-quiz";
import { GenerateMore } from "@/components/quizzes/generate-more";
import { GenerationPanel } from "@/components/quizzes/generation-panel";
import { QuestionCard, type QuestionView } from "@/components/quizzes/question-card";
import { RunSummary, type RunView } from "@/components/quizzes/run-summary";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PublishPanel } from "@/components/publishing/publish-panel";
import { DuplicateQuiz } from "@/components/quizzes/duplicate-quiz";
import { QuizSettings } from "@/components/quizzes/quiz-settings";
import { quizChecklist } from "@/lib/publishing";
import { requireOwnedQuiz } from "@/lib/access";
import { expireStaleRuns } from "@/lib/ai/run";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Review quiz" };

const VIEWS = [
  { id: "pending", label: "Pending", status: "PENDING" },
  { id: "approved", label: "Approved", status: "APPROVED" },
  { id: "rejected", label: "Rejected", status: "REJECTED" },
] as const;

const EMPTY = {
  pending: { title: "Nothing waiting for review.", body: "Every question has been approved or rejected. Generate more, or add one yourself." },
  approved: { title: "No approved questions yet.", body: "Approve questions from the Pending tab. Only approved questions can be published in a later step." },
  rejected: { title: "No rejected questions.", body: "Questions you reject are kept here, so you can restore one if you change your mind." },
} as const;

export default async function QuizBoard({ params, searchParams }: PageProps<"/instructor/courses/[courseId]/quizzes/[quizId]">) {
  const { courseId, quizId } = await params;
  const user = await requireRole("INSTRUCTOR");
  const quiz = await requireOwnedQuiz(user, courseId, quizId);
  await expireStaleRuns({ quizId });

  const [counts, runs, materials, attemptCount] = await Promise.all([
    db.question.groupBy({ by: ["status"], where: { quizId }, _count: { _all: true } }),
    db.generationRun.findMany({ where: { quizId }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.quizMaterial.findMany({ where: { quizId }, select: { material: { select: { id: true, title: true } } } }),
    db.attempt.count({ where: { quizId } }),
  ]);
  const published = quiz.status === "PUBLISHED";
  const locked = published || attemptCount > 0;
  const count = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const totals = { pending: count("PENDING"), approved: count("APPROVED"), rejected: count("REJECTED") };

  const wanted = (await searchParams).view;
  const view = VIEWS.find((v) => v.id === wanted) ?? (totals.pending > 0 ? VIEWS[0] : totals.approved > 0 ? VIEWS[1] : VIEWS[0]);
  const rows = await db.question.findMany({ where: { quizId, status: view.status }, orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } });
  const questions: QuestionView[] = rows.map((q) => ({
    id: q.id, prompt: q.prompt, explanation: q.explanation, sourceExcerpt: q.sourceExcerpt, difficulty: q.difficulty, status: q.status, origin: q.origin, edited: q.editedAt != null,
    options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
  }));

  const active = runs.find((r) => r.status === "RUNNING");
  const last = runs.find((r) => r.status !== "RUNNING" && r.requestedCount > 1) ?? null;
  const lastView: RunView | null = last && last.status !== "RUNNING" ? { status: last.status, requested: last.requestedCount, accepted: last.acceptedCount, rejected: last.rejectedCount, failureReason: last.failureReason, details: last.details as RunView["details"] } : null;
  const base = `/instructor/courses/${courseId}`;

  return (
    <>
      <header className="mb-8 max-w-3xl">
        <Link href={`${base}?tab=quizzes`} className="text-sm text-ink-soft hover:text-ink">← Quizzes</Link>
        <div className="mt-4 flex items-center gap-2">
          <Badge variant="secondary">{published ? "Published" : "Draft"}</Badge>
          <span className="eyebrow">{materials.length} {materials.length === 1 ? "file" : "files"}</span>
        </div>
        <h1 className="mt-3 text-h1">{quiz.title}</h1>
        <Link href={`${base}/quizzes/${quizId}/results`} className="mt-2 inline-block text-sm font-medium hover:underline">View results →</Link>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">From {materials.map((m) => m.material.title).join(", ") || "material that was deleted"}. Only approved questions are ever shown to students.</p>
      </header>

      <PublishPanel
        kind="quiz"
        id={quizId}
        published={published}
        items={quizChecklist({ approved: totals.approved, durationMinutes: quiz.durationMinutes })}
        locked={locked ? (published ? "Questions and settings are locked while the quiz is live, so no student can be scored against a changed question. Unpublish to edit." : "Students have attempted this quiz, so its questions and settings stay locked to keep their scores valid.") : undefined}
      />
      {locked && <DuplicateQuiz quizId={quizId} />}
      <QuizSettings quizId={quizId} durationMinutes={quiz.durationMinutes} passPercentage={quiz.passPercentage} locked={locked} />

      {active && <GenerationPanel key={active.id} runId={active.id} initialPhase={active.phase} requested={active.requestedCount} />}
      {!active && lastView && <RunSummary run={lastView} />}

      <div className="mb-8 flex flex-wrap items-start gap-3">
        <GenerateMore quizId={quizId} disabled={locked || !!active || materials.length === 0} label={totals.pending + totals.approved + totals.rejected === 0 ? "Generate questions" : "Generate more"} defaultOpen={false} />
        {!locked && <AddQuestion quizId={quizId} />}
      </div>

      <nav aria-label="Question status" className="mb-6 flex gap-1 overflow-x-auto border-b border-rule">
        {VIEWS.map((v) => (
          <Link key={v.id} href={`${base}/quizzes/${quizId}?view=${v.id}`} replace aria-current={view.id === v.id ? "page" : undefined} className={cn("-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors", view.id === v.id ? "border-vermilion text-ink" : "border-transparent text-ink-soft hover:text-ink")}>
            {v.label}
            <span className={cn("ml-1.5 text-xs", v.id === "pending" && totals.pending > 0 ? "font-semibold text-vermilion" : "text-ink-soft")}>{totals[v.id]}</span>
          </Link>
        ))}
      </nav>

      {questions.length === 0 && active ? (
        <div aria-hidden className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="grid gap-5 rounded-xl border border-rule bg-card p-5 lg:grid-cols-[1fr_19rem]">
              <div className="space-y-3">
                <Skeleton className="h-5 w-4/5" />
                {[0, 1, 2, 3].map((j) => <Skeleton key={j} className="h-9" />)}
              </div>
              <Skeleton className="h-28" />
            </div>
          ))}
        </div>
      ) : questions.length === 0 ? (
        <section className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 sm:p-9">
          <h2 className="text-h3">{totals.pending + totals.approved + totals.rejected === 0 && !active ? "No questions yet." : EMPTY[view.id].title}</h2>
          <p className="mt-2 max-w-xl leading-relaxed text-ink-soft">{totals.pending + totals.approved + totals.rejected === 0 && !active ? "Use “Generate questions” above to draft them from your material, or add one by hand." : EMPTY[view.id].body}</p>
        </section>
      ) : (
        <ul className="space-y-4">
          {questions.map((q, i) => (
            <li key={q.id}>
              <QuestionCard q={q} index={i + 1} locked={locked} />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-14 border-t border-rule pt-6">
        {locked ? <p className="text-sm text-ink-soft">A published or attempted quiz cannot be deleted. Unpublish it first.</p> : <DeleteQuiz quizId={quizId} courseId={courseId} />}
      </div>
    </>
  );
}
