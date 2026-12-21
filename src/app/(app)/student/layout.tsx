import { AppShell } from "@/components/app/app-shell";
import { requireRole } from "@/lib/auth";

// Pages re-check the role themselves: layouts don't re-render on client navigation.
export default async function StudentLayout({ children }: LayoutProps<"/student">) {
  const user = await requireRole("STUDENT");
  return <AppShell user={user} items={[{ href: "/student", label: "Overview", exact: true }, { href: "/student/courses", label: "Catalogue" }, { href: "/student/my-courses", label: "My courses" }, { href: "/student/progress", label: "Progress" }]}>{children}</AppShell>;
}
