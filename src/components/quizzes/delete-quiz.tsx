"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteQuiz } from "@/app/(app)/instructor/courses/[courseId]/quizzes/actions";

export function DeleteQuiz({ quizId, courseId }: { quizId: string; courseId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!confirming) return <button type="button" onClick={() => setConfirming(true)} className="text-sm font-medium text-destructive hover:underline">Delete this quiz</button>;
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <span>Delete the quiz and all its questions?</span>
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await deleteQuiz(quizId); if (!r.ok) return setError(r.error); router.push(`/instructor/courses/${courseId}?tab=quizzes`); router.refresh(); })} className="rounded-md bg-destructive/10 px-2.5 py-1.5 font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50">{pending ? "Deleting…" : "Delete"}</button>
      <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="rounded-md px-2.5 py-1.5 font-medium hover:bg-paper-deep">Cancel</button>
      {error && <span role="alert" className="text-destructive">{error}</span>}
    </span>
  );
}
