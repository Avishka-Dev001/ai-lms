import { DitherArt } from "@/components/dither/dither";
import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { DeleteCourse } from "@/components/courses/delete-course";
import { MaterialList } from "@/components/courses/material-list";
import { AutoRefresh } from "@/components/courses/auto-refresh";
import { MaterialUploader } from "@/components/courses/material-uploader";
import { QuizList, type QuizRow } from "@/components/quizzes/quiz-list";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PublishPanel } from "@/components/publishing/publish-panel";
import { courseActivity } from "@/lib/results";
import { courseChecklist } from "@/lib/publishing";
import { requireOwnedCourse } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { LEVEL_LABEL } from "@/lib/courses";
import { db } from "@/lib/db";
import { MAX_FILES_PER_COURSE } from "@/lib/materials/limits";
import { extractMaterial, staleMaterialIds } from "@/lib/materials/process";
import { expireStaleRuns } from "@/lib/ai/run";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Course workspace" };
// Server actions on this page (file processing) and the after() recovery inherit this limit; extraction of a 20 MB file is well inside it.
export const maxDuration = 60;

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "materials", label: "Materials" },
  { id: "quizzes", label: "Quizzes" },
  { id: "results", label: "Results" },
] as const;
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function CourseWorkspace({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ tab?: string }> }) {
  const user = await requireRole("INSTRUCTOR");
  const course = await requireOwnedCourse(user, (await params).courseId);
  const wanted = (await searchParams).tab;
  const tab = TABS.find((t) => t.id === wanted)?.id ?? "overview";

  // Recovery: files whose processing died (tab closed, function killed) are finished or failed in the background,
  // and the AutoRefresh below shows the outcome. A normal page load never waits for it.
  const stale = await staleMaterialIds(course.id);
  if (stale.length > 0) after(() => Promise.all(stale.map((id) => extractMaterial(id, "recover"))));
  await expireStaleRuns({ quiz: { courseId: course.id } });
  const materials = await db.material.findMany({
    where: { courseId: course.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, fileName: true, mimeType: true, sizeBytes: true, status: true, wordCount: true, pageCount: true, failureReason: true, injectionFlags: true, createdAt: true },
  });
  const enrolled = tab === "overview" ? await db.enrollment.count({ where: { courseId: course.id } }) : 0;
  const processing = materials.some((m) => m.status === "PROCESSING" || m.status === "UPLOADED");
  const ready = materials.filter((m) => m.status === "READY");
  const words = ready.reduce((n, m) => n + (m.wordCount ?? 0), 0);
  const base = `/instructor/courses/${course.id}`;

  const activity = tab === "results" ? await courseActivity(course.id) : null;
  let quizRows: QuizRow[] = [];
  if (tab === "quizzes") {
    const [quizzes, counts, running] = await Promise.all([
      db.quiz.findMany({ where: { courseId: course.id }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, status: true, durationMinutes: true, createdAt: true, _count: { select: { materials: true } } } }),
      db.question.groupBy({ by: ["quizId", "status"], where: { quiz: { courseId: course.id } }, _count: { _all: true } }),
      db.generationRun.findMany({ where: { quiz: { courseId: course.id }, status: "RUNNING" }, select: { quizId: true } }),
    ]);
    const n = (quizId: string, status: string) => counts.find((c) => c.quizId === quizId && c.status === status)?._count._all ?? 0;
    quizRows = quizzes.map((q) => ({ id: q.id, title: q.title, published: q.status === "PUBLISHED", materialCount: q._count.materials, pending: n(q.id, "PENDING"), approved: n(q.id, "APPROVED"), rejected: n(q.id, "REJECTED"), running: running.some((r) => r.quizId === q.id), createdAt: q.createdAt }));
  }

  return (
    <>
      <header className="mb-8 max-w-3xl">
        <Link href="/instructor/courses" className="text-sm text-ink-soft hover:text-ink">← All courses</Link>
        <div className="mt-4 flex items-center gap-2">
          <Badge variant="secondary">{course.status === "DRAFT" ? "Draft" : "Published"}</Badge>
          <span className="eyebrow">{course.category} · {LEVEL_LABEL[course.level]}</span>
        </div>
        <h1 className="mt-3 text-h1">{course.title}</h1>
        <p className="mt-3 leading-relaxed text-ink-soft">{course.summary}</p>
      </header>

      <nav aria-label="Course sections" className="mb-8 flex gap-1 overflow-x-auto border-b border-rule">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "overview" ? base : `${base}?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn("-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors", tab === t.id ? "border-vermilion text-ink" : "border-transparent text-ink-soft hover:text-ink")}
          >
            {t.label}
            {t.id === "materials" && <span className="ml-1.5 text-xs text-ink-soft">{materials.length}</span>}
          </Link>
        ))}
      </nav>

      {tab === "overview" && <PublishPanel kind="course" id={course.id} published={course.status === "PUBLISHED"} items={courseChecklist({ description: course.description, readyMaterials: ready.length })} />}

      {tab === "overview" && (
        <div className="grid gap-10 lg:grid-cols-[1fr_16rem]">
          <section>
            <h2 className="text-h3">About this course</h2>
            <p className="mt-3 max-w-2xl whitespace-pre-line leading-relaxed">{course.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`${base}/edit`} className={buttonVariants({ variant: "outline", size: "lg", className: "h-9 px-4 text-sm" })}>Edit details</Link>
              <Link href={`${base}?tab=materials`} className={buttonVariants({ size: "lg", className: "h-9 px-4 text-sm" })}>Upload material</Link>
            </div>
            <div className="mt-12 border-t border-rule pt-6">
              <h2 className="text-h3">Delete this course</h2>
              <p className="mb-4 mt-2 max-w-xl text-sm text-ink-soft">Removes the course and every file uploaded to it.</p>
              <DeleteCourse courseId={course.id} title={course.title} fileCount={materials.length} />
            </div>
          </section>
          <dl className="grid grid-cols-2 gap-4 self-start lg:grid-cols-1">
            <Stat label="Files" value={materials.length} />
            <Stat label="Ready for quizzes" value={ready.length} />
            <Stat label="Students enrolled" value={enrolled} />
            <Stat label="Words extracted" value={words.toLocaleString()} />
            <div className="col-span-2 text-xs text-ink-soft lg:col-span-1">Created {dateFmt.format(course.createdAt)}</div>
          </dl>
        </div>
      )}

      {tab === "materials" && (
        <section className="space-y-8">
          <MaterialUploader courseId={course.id} remaining={Math.max(0, MAX_FILES_PER_COURSE - materials.length)} />
          {materials.length === 0 ? (
            <div className="rounded-xl border border-rule bg-card p-6 sm:p-9">
              <h2 className="text-h3">No files yet</h2>
              <p className="mt-2 max-w-xl leading-relaxed text-ink-soft">This is where your lecture notes and handouts will be listed. Each file is read once on upload; you will see its word count here and whether anything needs your attention.</p>
            </div>
          ) : (
            <div>
              <h2 className="mb-3 text-h3">Uploaded files</h2>
              <MaterialList materials={materials} />
            </div>
          )}
        </section>
      )}

      {tab === "quizzes" && <QuizList courseId={course.id} quizzes={quizRows} readyCount={ready.length} />}
      {activity && (
        <section className="space-y-8">
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <Stat label="Students enrolled" value={activity.enrolled} />
            <Stat label="Attempts, last 7 days" value={activity.attemptsLast7Days} />
            <Stat label="Quizzes" value={activity.quizzes.length} />
          </dl>
          {activity.quizzes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 sm:p-9">
              <DitherArt variant="chart" className="mb-3 h-12 w-16" />
              <h2 className="text-h3">No quizzes yet.</h2>
              <p className="mt-2 max-w-xl leading-relaxed text-ink-soft">Results appear here once students start taking the quizzes you publish.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-rule bg-card">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="border-b border-rule text-xs text-ink-soft">
                  <tr><th className="p-3 font-medium sm:p-4">Quiz</th><th className="p-3 font-medium">Attempts</th><th className="p-3 font-medium">Students</th><th className="p-3 font-medium">Average</th><th className="p-3 font-medium">Pass rate</th></tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {activity.quizzes.map((q) => (
                    <tr key={q.id}>
                      <td className="p-3 sm:p-4"><Link href={`${base}/quizzes/${q.id}/results`} className="font-medium hover:underline">{q.title}</Link><span className="ml-2 text-xs text-ink-soft">{q.status === "PUBLISHED" ? "Published" : "Draft"}</span></td>
                      <td className="p-3">{q.attempts}</td><td className="p-3">{q.students}</td>
                      <td className="p-3">{q.averagePct === null ? "—" : `${q.averagePct}%`}</td><td className="p-3">{q.passRatePct === null ? "—" : `${q.passRatePct}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      <AutoRefresh active={processing || quizRows.some((q) => q.running)} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-rule bg-card p-4">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-2 font-display text-4xl leading-none">{value}</dd>
    </div>
  );
}
