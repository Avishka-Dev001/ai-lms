import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getStudentCourse } from "@/lib/catalogue";

/** Draft, unpublished or missing courses get a real HTTP 404 (no loading.tsx above this layout). */
export default async function StudentCourseLayout({ children, params }: LayoutProps<"/student/courses/[courseId]">) {
  const user = await requireRole("STUDENT");
  if (!(await getStudentCourse((await params).courseId, user.id))) notFound();
  return children;
}
