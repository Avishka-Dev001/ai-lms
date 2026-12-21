import { AppShell } from "@/components/app/app-shell";
import { requireRole } from "@/lib/auth";

// Quiz pages (intro, player, results) belong to an enrolled course, so they highlight "My courses".
const QUIZ_PATH = "^/student/courses/[^/]+/quizzes";

// Pages re-check the role themselves: layouts don't re-render on client navigation.
export default async function StudentLayout({ children }: LayoutProps<"/student">) {
  const user = await requireRole("STUDENT");
  return <AppShell user={user} items={[{ href: "/student", label: "Overview", exact: true }, { href: "/student/courses", label: "Catalogue", exclude: QUIZ_PATH }, { href: "/student/my-courses", label: "My courses", include: QUIZ_PATH }, { href: "/student/progress", label: "Progress" }]}>{children}</AppShell>;
}
