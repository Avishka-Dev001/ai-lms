import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CourseCardView } from "@/components/student/course-card";
import { listMyCourses } from "@/lib/catalogue";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Student overview" };

export default async function StudentOverview() {
  const user = await requireRole("STUDENT");
  const [mine, attempts] = await Promise.all([
    listMyCourses(user.id),
    db.attempt.findMany({
      where: { userId: user.id, status: "SUBMITTED" },
      select: { score: true, totalQuestions: true },
    }),
  ]);
  const enrolled = mine.length;
  const scored = attempts.filter((a) => a.score !== null && a.totalQuestions > 0);
  const average = scored.length
    ? Math.round((scored.reduce((sum, a) => sum + (a.score ?? 0) / a.totalQuestions, 0) / scored.length) * 100)
    : null;
  const firstName = user.name?.split(" ")[0];

  return (
    <>
      <PageHeader
        eyebrow="Student overview"
        title={firstName ? `Welcome, ${firstName}.` : "Welcome."}
        lead="Your courses, the quizzes you’ve taken, and how you’re doing across them."
      />
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Enrolled courses" value={enrolled} hint="Courses you’ve joined from the catalogue." />
        <StatCard label="Quizzes completed" value={attempts.length} hint="Submitted attempts across all courses." />
        <StatCard
          label="Average score"
          value={average === null ? "—" : `${average}%`}
          hint={average === null ? "Appears after your first completed quiz." : "Mean percentage over completed quizzes."}
        />
      </dl>
      {enrolled === 0 ? (
        <div className="mt-10">
          <EmptyState
            eyebrow="Nothing here yet"
            title="You haven’t joined a course."
            body="Once you enrol, your courses, study material and quizzes gather on this page. Start in the catalogue."
            steps={[
              { title: "Find a course", body: "Browse published courses from instructors and read what each one covers." },
              { title: "Read the material", body: "Open the PDFs and documents your instructor has uploaded." },
              { title: "Take the quiz", body: "A timed quiz with shuffled questions, scored by the server, with the source for each answer." },
            ]}
          />
          <Link href="/student/courses" className={buttonVariants({ size: "lg", className: "mt-6 h-10 px-5 text-sm" })}>Browse the catalogue</Link>
        </div>
      ) : (
        <section className="mt-10" aria-labelledby="next">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="next" className="text-h3">Continue studying</h2>
            <Link href="/student/courses" className={buttonVariants({ variant: "outline", className: "h-9 px-4 text-sm" })}>Find another course</Link>
          </div>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {mine.slice(0, 3).map((r) => <li key={r.course.id}><CourseCardView c={r.course} /></li>)}
          </ul>
          {mine.length > 3 && <Link href="/student/my-courses" className="mt-4 inline-block text-sm font-medium hover:underline">All {mine.length} courses →</Link>}
        </section>
      )}
    </>
  );
}
