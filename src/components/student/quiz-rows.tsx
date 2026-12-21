import { Clock } from "lucide-react";
import type { StudentQuiz } from "@/lib/catalogue";

/**
 * Phase 5 plugs in here: replace the trailing <span> with a link/button to the attempt flow
 * (`/student/courses/[courseId]/quizzes/[quizId]`). Nothing links anywhere until that route exists.
 */
export function StudentQuizzes({ quizzes }: { quizzes: StudentQuiz[] }) {
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
      {quizzes.map((q) => (
        <li key={q.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:p-5">
          <div className="min-w-0 flex-1 basis-48">
            <p className="font-medium">{q.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-ink-soft">
              <span>{q.questionCount} {q.questionCount === 1 ? "question" : "questions"}</span>
              <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{q.durationMinutes} min</span>
            </p>
          </div>
          <span className="text-xs text-ink-soft">Attempts open soon</span>
        </li>
      ))}
    </ul>
  );
}
