"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { duplicateQuiz } from "@/app/(app)/instructor/courses/[courseId]/quizzes/actions";

export function DuplicateQuiz({ quizId }: { quizId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="mb-8 rounded-xl border border-rule bg-card p-5 sm:p-6">
      <p className="text-sm leading-relaxed text-ink-soft">This quiz is locked, so students’ scores can’t change under them. To change it, copy it into a new draft: all questions and settings come along, and the original and its attempts stay untouched.</p>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => { setError(null); const r = await duplicateQuiz(quizId); if (!r.ok) return setError(r.error); router.push(`${window.location.pathname.replace(/\/quizzes\/[^/]+.*$/, "")}/quizzes/${r.quizId}`); router.refresh(); })}
        className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-rule px-3.5 text-sm font-medium hover:bg-paper-deep disabled:opacity-50"
      >
        {pending && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
        {pending ? "Duplicating…" : "Duplicate as new draft"}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </section>
  );
}
