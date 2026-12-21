import { firstName } from "@/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Instructor overview" };

export default async function InstructorOverview() {
  const user = await requireRole("INSTRUCTOR");
  const mine = { instructorId: user.id };
  const [courses, published, materials, students, publishedQuizzes] = await Promise.all([
    db.course.count({ where: mine }),
    db.course.count({ where: { ...mine, status: "PUBLISHED" } }),
    db.material.count({ where: { course: mine } }),
    db.enrollment.count({ where: { course: mine } }),
    db.quiz.count({ where: { course: mine, status: "PUBLISHED" } }),
  ]);
  const first = firstName(user.name);

  return (
    <>
      <PageHeader
        eyebrow="Instructor overview"
        title={first ? `Welcome, ${first}.` : "Welcome."}
        lead="This is your teaching desk: your courses, the material behind them, and who is learning from it."
      />
      <dl className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <StatCard label="Courses" value={courses} hint="Drafts and published courses you own." />
        <StatCard label="Published" value={published} hint="Courses visible in the student catalogue." />
        <StatCard label="Live quizzes" value={publishedQuizzes} hint="Published quizzes students can see." />
        <StatCard label="Study files" value={materials} hint="PDF, DOC and DOCX across your courses." />
        <StatCard label="Enrolments" value={students} hint="Students enrolled in your courses." />
      </dl>
      {courses === 0 && (
        <div className="mt-10">
          <EmptyState
            eyebrow="Nothing here yet"
            title="Your first quiz starts with a course."
            body="You haven’t created a course, so there’s no material, quiz or student activity to show yet. Here is how the workflow runs."
            steps={[
              { title: "Create a course", body: "A title, a short summary and a level. Keep it as a draft while you build." },
              { title: "Upload your material", body: "Lecture notes, handouts or slide exports in PDF, DOC or DOCX. Stored privately." },
              { title: "Generate and approve", body: "AI drafts questions from your files. You edit, approve and publish." },
            ]}
          />
          <Link href="/instructor/courses/new" className={buttonVariants({ size: "lg", className: "mt-6 h-10 px-5 text-sm" })}>
            Create your first course
          </Link>
        </div>
      )}
    </>
  );
}
