import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { DeleteCourse } from "@/components/courses/delete-course";
import { MaterialList } from "@/components/courses/material-list";
import { MaterialUploader } from "@/components/courses/material-uploader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requireOwnedCourse } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { LEVEL_LABEL } from "@/lib/courses";
import { db } from "@/lib/db";
import { MAX_FILES_PER_COURSE } from "@/lib/materials/limits";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Course workspace" };
// Server actions on this page (file processing) inherit this limit; extraction of a 20 MB file is well inside it.
export const maxDuration = 60;

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "materials", label: "Materials" },
  { id: "quizzes", label: "Quizzes" },
] as const;
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
const staleCutoff = () => new Date(Date.now() - 10 * 60 * 1000);

export default async function CourseWorkspace({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ tab?: string }> }) {
  const user = await requireRole("INSTRUCTOR");
  const course = await requireOwnedCourse(user, (await params).courseId);
  const wanted = (await searchParams).tab;
  const tab = TABS.find((t) => t.id === wanted)?.id ?? "overview";

  // Uploads whose processing was interrupted (tab closed, function killed) must not spin forever.
  await db.material.updateMany({
    where: { courseId: course.id, status: { in: ["PROCESSING", "UPLOADED"] }, createdAt: { lt: staleCutoff() } },
    data: { status: "FAILED", failureReason: "Processing was interrupted before it finished. Delete this file and upload it again." },
  });
  const materials = await db.material.findMany({
    where: { courseId: course.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, fileName: true, mimeType: true, sizeBytes: true, status: true, wordCount: true, pageCount: true, failureReason: true, injectionFlags: true, createdAt: true },
  });
  const ready = materials.filter((m) => m.status === "READY");
  const words = ready.reduce((n, m) => n + (m.wordCount ?? 0), 0);
  const base = `/instructor/courses/${course.id}`;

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

      {tab === "quizzes" && (
        <section className="rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 sm:p-9">
          <Lock className="size-5 text-ink-soft" aria-hidden />
          <h2 className="mt-3 text-h2">Quizzes arrive after your material is ready.</h2>
          <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
            {ready.length > 0
              ? `${ready.length} ${ready.length === 1 ? "file is" : "files are"} ready with ${words.toLocaleString()} words of text. Quiz generation is not available yet; when it is, it will start from these files and you will review every question before anything is published.`
              : "Upload at least one file and wait for it to be marked Ready. Quiz generation is not available yet; when it is, it will start from your ready files and you will review every question before anything is published."}
          </p>
          <Link href={`${base}?tab=materials`} className={buttonVariants({ variant: "outline", size: "lg", className: "mt-5 h-9 px-4 text-sm" })}>Go to materials</Link>
        </section>
      )}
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
