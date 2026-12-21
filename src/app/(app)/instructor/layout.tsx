import { AppShell } from "@/components/app/app-shell";
import { requireRole } from "@/lib/auth";

// Pages re-check the role themselves: layouts don't re-render on client navigation.
export default async function InstructorLayout({ children }: LayoutProps<"/instructor">) {
  const user = await requireRole("INSTRUCTOR");
  return <AppShell user={user} items={[{ href: "/instructor", label: "Overview", exact: true }, { href: "/instructor/courses", label: "Courses" }]}>{children}</AppShell>;
}
