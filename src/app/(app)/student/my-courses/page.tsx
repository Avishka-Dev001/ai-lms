import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { CourseCardView } from "@/components/student/course-card";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { listMyCourses } from "@/lib/catalogue";

export const metadata: Metadata = { title: "My courses" };

export default async function MyCourses() {
  const user = await requireRole("STUDENT");
  const rows = await listMyCourses(user.id);
  return (
    <>
      <PageHeader eyebrow="My courses" title="Your enrolled courses." lead="Open a course to read its material and see its quizzes." />
      {rows.length === 0 ? (
        <>
          <EmptyState
            eyebrow="Nothing here yet"
            title="You haven’t enrolled in a course."
            body="Courses you join appear here with a shortcut to their material and quizzes. Enrolling takes one click from the catalogue."
            steps={[{ title: "Browse", body: "Search the published courses by topic, category or level." }, { title: "Enrol", body: "Open a course and press Enrol." }, { title: "Study", body: "Material and quizzes unlock straight away." }]}
          />
          <Link href="/student/courses" className={buttonVariants({ size: "lg", className: "mt-6 h-10 px-5 text-sm" })}>Browse the catalogue</Link>
        </>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map((r) => <li key={r.course.id}><CourseCardView c={r.course} /></li>)}</ul>
      )}
    </>
  );
}
