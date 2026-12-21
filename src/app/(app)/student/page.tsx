import type { Metadata } from "next";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Student overview" };

export default async function StudentOverview() {
  const user = await requireRole("STUDENT");
  const [enrolled, attempts] = await Promise.all([
    db.enrollment.count({ where: { userId: user.id } }),
    db.attempt.findMany({
      where: { userId: user.id, status: "SUBMITTED" },
      select: { score: true, totalQuestions: true },
    }),
  ]);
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
      {enrolled === 0 && (
        <div className="mt-10">
          <EmptyState
            eyebrow="Nothing here yet"
            title="You haven’t joined a course."
            body="Once you enrol, your courses, study material and quiz results gather on this page. The course catalogue is the next thing being built; this is how it will work."
            steps={[
              { title: "Find a course", body: "Browse published courses from instructors and read what each one covers." },
              { title: "Read the material", body: "Open the PDFs and documents your instructor has uploaded." },
              { title: "Take the quiz", body: "A timed quiz with shuffled questions, scored by the server, with the source for each answer." },
            ]}
          />
        </div>
      )}
    </>
  );
}
