import type { Metadata } from "next";
import Link from "next/link";
import { NewQuizForm } from "@/components/quizzes/new-quiz-form";
import { buttonVariants } from "@/components/ui/button";
import { requireOwnedCourse } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "New quiz" };

export default async function NewQuizPage({ params }: PageProps<"/instructor/courses/[courseId]/quizzes/new">) {
  const user = await requireRole("INSTRUCTOR");
  const course = await requireOwnedCourse(user, (await params).courseId);
  const base = `/instructor/courses/${course.id}`;
  const rows = await db.material.findMany({
    where: { courseId: course.id, status: "READY", extractedText: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, wordCount: true, pageCount: true, injectionFlags: true },
  });
  const materials = rows.map((m) => ({ id: m.id, title: m.title, words: m.wordCount ?? 0, pages: m.pageCount, flagged: Array.isArray(m.injectionFlags) && m.injectionFlags.length > 0 }));

  return (
    <>
      <header className="mb-10 max-w-2xl">
        <Link href={`${base}?tab=quizzes`} className="text-sm text-ink-soft hover:text-ink">← {course.title}</Link>
        <p className="eyebrow mt-4 text-vermilion">New quiz</p>
        <h1 className="mt-3 text-h1">Draft a quiz from your material.</h1>
        <p className="mt-3 leading-relaxed text-ink-soft">The AI writes questions only from the files you choose, and every question must quote them word for word. You review each one before it can be used.</p>
      </header>
      {materials.length === 0 ? (
        <section className="max-w-xl rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 sm:p-9">
          <h2 className="text-h3">No file is ready yet.</h2>
          <p className="mt-2 leading-relaxed text-ink-soft">A quiz needs at least one file whose text was read successfully. Upload one, or fix a failed file from the Materials tab.</p>
          <Link href={`${base}?tab=materials`} className={buttonVariants({ size: "lg", className: "mt-5 h-10 px-4 text-sm" })}>Go to materials</Link>
        </section>
      ) : (
        <NewQuizForm courseId={course.id} materials={materials} />
      )}
    </>
  );
}
