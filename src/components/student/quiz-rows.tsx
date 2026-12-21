import Link from "next/link";
import { Clock } from "lucide-react";
import type { StudentQuiz } from "@/lib/catalogue";

export function StudentQuizzes({ courseId, quizzes, best }: { courseId: string; quizzes: StudentQuiz[]; best: Record<string, number> }) {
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
          {best[q.id] !== undefined && <span className="text-xs text-ink-soft tabular-nums">Best {best[q.id]}%</span>}
          <Link href={`/student/courses/${courseId}/quizzes/${q.id}`} className="rounded-lg border border-rule px-4 py-2 text-sm font-medium hover:bg-paper-deep">{best[q.id] === undefined ? "Open quiz" : "Review or retake"}</Link>
        </li>
      ))}
    </ul>
  );
}
