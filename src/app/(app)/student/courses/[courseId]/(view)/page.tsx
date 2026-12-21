import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnrollButton } from "@/components/student/enroll-button";
import { StudentMaterials } from "@/components/student/material-rows";
import { StudentQuizzes } from "@/components/student/quiz-rows";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth";
import { getStudentCourse, instructorName, listStudentMaterials, listStudentQuizzes } from "@/lib/catalogue";
import { percent } from "@/lib/attempt-rules";
import { db } from "@/lib/db";
import { LEVEL_LABEL } from "@/lib/courses";

export const metadata: Metadata = { title: "Course" };
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function CourseDetail({ params }: PageProps<"/student/courses/[courseId]">) {
  const user = await requireRole("STUDENT");
  const course = await getStudentCourse((await params).courseId, user.id);
  if (!course) notFound();
  const [materials, quizzes] = course.enrolled ? await Promise.all([listStudentMaterials(course.id), listStudentQuizzes(course.id)]) : [[], []];
  const attempts = course.enrolled && quizzes.length ? await db.attempt.findMany({ where: { userId: user.id, quizId: { in: quizzes.map((q) => q.id) }, status: { in: ["SUBMITTED", "EXPIRED"] }, score: { not: null } }, select: { quizId: true, score: true, totalQuestions: true } }) : [];
  const best: Record<string, number> = {};
  for (const a of attempts) best[a.quizId] = Math.max(best[a.quizId] ?? 0, percent(a.score ?? 0, a.totalQuestions));
  const n = course._count;

  return (
    <>
      <header className="mb-10 max-w-3xl">
        <Link href={course.enrolled ? "/student/my-courses" : "/student/courses"} className="text-sm text-ink-soft hover:text-ink">← {course.enrolled ? "My courses" : "Catalogue"}</Link>
        <div className="mt-4 flex items-center gap-2">
          {course.enrolled && <Badge variant="secondary">Enrolled</Badge>}
          <span className="eyebrow">{course.category} · {LEVEL_LABEL[course.level]}</span>
        </div>
        <h1 className="mt-3 text-h1">{course.title}</h1>
        <p className="mt-3 leading-relaxed text-ink-soft">{course.summary}</p>
        <p className="mt-3 text-sm text-ink-soft">Taught by <span className="font-medium text-ink">{instructorName(course.instructor.name)}</span>{course.publishedAt && ` · published ${dateFmt.format(course.publishedAt)}`}</p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[1fr_16rem]">
        <div className="min-w-0 space-y-12">
          <section>
            <h2 className="text-h3">About this course</h2>
            <p className="mt-3 max-w-2xl whitespace-pre-line leading-relaxed">{course.description}</p>
          </section>

          {course.enrolled ? (
            <>
              <section aria-labelledby="mat">
                <h2 id="mat" className="mb-3 text-h3">Study material</h2>
                {materials.length === 0 ? <p className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 text-sm text-ink-soft">No files are available in this course right now.</p> : <StudentMaterials materials={materials} />}
              </section>
              <section aria-labelledby="qz">
                <h2 id="qz" className="mb-3 text-h3">Quizzes</h2>
                {quizzes.length === 0 ? <p className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 text-sm text-ink-soft">Your instructor has not published a quiz for this course yet. It will appear here when they do.</p> : <StudentQuizzes courseId={course.id} quizzes={quizzes} best={best} />}
              </section>
            </>
          ) : (
            <section className="rounded-xl border border-rule bg-card p-6 sm:p-8">
              <p className="eyebrow text-vermilion">Enrol to continue</p>
              <h2 className="mt-2 text-h3">{n.materials} {n.materials === 1 ? "file" : "files"} and {n.quizzes} {n.quizzes === 1 ? "quiz" : "quizzes"} are waiting.</h2>
              <p className="mb-5 mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">Enrolling is free and immediate. It unlocks the study files for viewing and download, and the quizzes in this course.</p>
              <EnrollButton courseId={course.id} />
            </section>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-3 self-start lg:grid-cols-1 lg:gap-4">
          {[["Files", n.materials], ["Quizzes", n.quizzes], ["Students enrolled", n.enrollments]].map(([l, v]) => (
            <div key={l} className="rounded-xl border border-rule bg-card p-4">
              <dt className="eyebrow">{l}</dt>
              <dd className="mt-2 font-display text-4xl leading-none">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
