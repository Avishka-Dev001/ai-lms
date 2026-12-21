import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/app/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { requireRole } from "@/lib/auth";
import { LEVEL_LABEL } from "@/lib/courses";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Your courses" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function CoursesPage() {
  const user = await requireRole("INSTRUCTOR");
  const courses = await db.course.findMany({
    where: { instructorId: user.id },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { materials: true, quizzes: true } }, materials: { where: { status: "READY" }, select: { wordCount: true } } },
  });

  return (
    <>
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="eyebrow">Courses</p>
          <h1 className="mt-3 text-h1">Your courses</h1>
          <p className="mt-3 leading-relaxed text-ink-soft">Every course you own, newest changes first. Only you can see or edit these.</p>
        </div>
        <Link href="/instructor/courses/new" className={buttonVariants({ size: "lg", className: "h-10 px-5 text-sm" })}>
          New course
        </Link>
      </header>

      {courses.length === 0 ? (
        <EmptyState
          eyebrow="No courses yet"
          title="A course is the home for your material."
          body="You haven’t created one, so there is nothing to list. Start with the basics; you can add files and edit details any time."
          steps={[
            { title: "Name it", body: "Title, summary, category and level." },
            { title: "Add material", body: "Upload PDF, DOC or DOCX files to the course." },
            { title: "Check the text", body: "We read each file once and show you what was extracted." },
          ]}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {courses.map((c) => {
            const words = c.materials.reduce((n, m) => n + (m.wordCount ?? 0), 0);
            return (
              <li key={c.id}>
                <Link href={`/instructor/courses/${c.id}`} className="group lift flex h-full flex-col rounded-xl border border-rule bg-card p-5 outline-none transition-colors hover:border-ink/40 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{c.status === "DRAFT" ? "Draft" : "Published"}</Badge>
                    <span className="eyebrow">{c.category} · {LEVEL_LABEL[c.level]}</span>
                  </div>
                  <h2 className="mt-4 text-h3 group-hover:underline">{c.title}</h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">{c.summary}</p>
                  <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-rule pt-4 text-xs text-ink-soft" style={{ marginTop: "1.5rem" }}>
                    <div><dt>Files</dt><dd className="mt-0.5 text-base font-medium text-ink">{c._count.materials}</dd></div>
                    <div><dt>Words ready</dt><dd className="mt-0.5 text-base font-medium text-ink">{words.toLocaleString()}</dd></div>
                    <div><dt>Updated</dt><dd className="mt-0.5 text-base font-medium text-ink">{dateFmt.format(c.updatedAt)}</dd></div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
