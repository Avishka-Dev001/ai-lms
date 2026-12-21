import { requireOwnedQuiz } from "@/lib/access";
import { requireRole } from "@/lib/auth";

/** Real 404 for a quiz that is missing or belongs to another instructor (no loading.tsx above this layout). */
export default async function QuizLayout({ children, params }: LayoutProps<"/instructor/courses/[courseId]/quizzes/[quizId]">) {
  const { courseId, quizId } = await params;
  const user = await requireRole("INSTRUCTOR");
  await requireOwnedQuiz(user, courseId, quizId);
  return children;
}
