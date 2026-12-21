import { requireOwnedCourse } from "@/lib/access";
import { requireRole } from "@/lib/auth";

/**
 * Ownership gate for everything under a course. It sits ABOVE every loading.tsx on purpose: nothing has been
 * streamed yet when notFound() runs here, so another instructor's (or a missing) course gets a real HTTP 404.
 * Do not add a loading.tsx at /instructor or /instructor/courses level; it would wrap this layout and turn the 404 back into a 200.
 */
export default async function CourseLayout({ children, params }: LayoutProps<"/instructor/courses/[courseId]">) {
  const user = await requireRole("INSTRUCTOR");
  await requireOwnedCourse(user, (await params).courseId);
  return children;
}
