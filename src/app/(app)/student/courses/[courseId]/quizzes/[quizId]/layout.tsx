import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { visibleQuiz } from "@/lib/attempts";

/** Real 404 unless the student is enrolled in the published course and the quiz is published (or they already have results in it). */
export default async function StudentQuizLayout({ children, params }: LayoutProps<"/student/courses/[courseId]/quizzes/[quizId]">) {
  const { courseId, quizId } = await params;
  const user = await requireRole("STUDENT");
  if (!(await visibleQuiz(user.id, courseId, quizId))) notFound();
  return children;
}
