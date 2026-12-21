import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { QuizPlayer } from "@/components/student/quiz-player";
import { requireRole } from "@/lib/auth";
import { loadPlayer } from "@/lib/attempts";

export const metadata: Metadata = { title: "Quiz in progress" };

export default async function AttemptPage({ params }: PageProps<"/student/courses/[courseId]/quizzes/[quizId]/attempt/[attemptId]">) {
  const { courseId, quizId, attemptId } = await params;
  const user = await requireRole("STUDENT");
  const data = await loadPlayer(user.id, attemptId);
  if (!data || data.quizId !== quizId || data.courseId !== courseId) notFound();
  if (data.done) redirect(`/student/courses/${courseId}/quizzes/${quizId}/results/${attemptId}`);
  return <QuizPlayer courseId={courseId} quizId={quizId} attemptId={attemptId} title={data.title} expiresAt={data.expiresAt} serverNow={data.serverNow} questions={data.questions} saved={data.answers} />;
}
