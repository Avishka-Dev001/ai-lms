"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { startQuizAttempt } from "@/app/(app)/student/courses/[courseId]/quizzes/actions";

export function StartQuizButton({ courseId, quizId, label, variant = "solid" }: { courseId: string; quizId: string; label: string; variant?: "solid" | "outline" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => {
          setError(null);
          const r = await startQuizAttempt(quizId);
          if (!r.ok) return setError(r.error);
          router.push(`/student/courses/${courseId}/quizzes/${quizId}/attempt/${r.attemptId}`);
        })}
        className={`inline-flex h-11 items-center gap-2 rounded-lg px-6 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 ${variant === "solid" ? "bg-ink text-paper hover:bg-ink/90" : "border border-rule hover:bg-paper-deep"}`}
      >
        {pending && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
        {pending ? "Starting…" : label}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
