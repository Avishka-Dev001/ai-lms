import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { CourseCardView } from "@/components/student/course-card";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { listCatalogue, publishedCategories } from "@/lib/catalogue";
import { LEVEL_LABEL } from "@/lib/courses";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Course catalogue" };

const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Catalogue({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireRole("STUDENT");
  const sp = await searchParams;
  const q = first(sp.q).trim().slice(0, 80);
  const category = first(sp.category).slice(0, 40);
  const level = LEVELS.find((l) => l === first(sp.level)) ?? "";
  const requested = Math.max(1, Math.floor(Number(first(sp.page))) || 1);

  const [result, categories] = await Promise.all([listCatalogue(user.id, { q, category, level, page: requested }), publishedCategories()]);
  const filtered = Boolean(q || category || level);
  const href = (page: number) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    if (level) p.set("level", level);
    if (page > 1) p.set("page", String(page));
    const s = p.toString();
    return `/student/courses${s ? `?${s}` : ""}`;
  };
  const field = "h-10 rounded-lg border border-rule bg-paper px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

  return (
    <>
      <PageHeader eyebrow="Catalogue" title="Find a course." lead="Every course here is published by an instructor and comes with study material and quizzes you can work through at your own pace." />

      <form role="search" method="get" className="mb-8 grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <label className="text-sm font-medium">Search
          <input name="q" type="search" defaultValue={q} maxLength={80} placeholder="Title, topic or instructor" className={cn(field, "mt-1.5 w-full")} />
        </label>
        <label className="text-sm font-medium">Category
          <select name="category" defaultValue={category} className={cn(field, "mt-1.5 w-full sm:w-44")}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Level
          <select name="level" defaultValue={level} className={cn(field, "mt-1.5 w-full sm:w-40")}>
            <option value="">All levels</option>
            {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className={buttonVariants({ size: "lg", className: "h-10 px-5 text-sm" })}>Apply</button>
          {filtered && <Link href="/student/courses" className={buttonVariants({ variant: "outline", size: "lg", className: "h-10 px-4 text-sm" })}>Clear</Link>}
        </div>
      </form>

      {result.total === 0 ? (
        filtered ? (
          <EmptyState
            eyebrow="No matches"
            title="No course fits those filters."
            body="Nothing published matches your search. Try fewer words, a different category, or clear the filters to see everything."
            steps={[{ title: "Shorten the search", body: "A single keyword such as “biology” matches titles, summaries and instructors." }, { title: "Widen the filters", body: "Set category and level back to All." }, { title: "Clear everything", body: "Use Clear to return to the full catalogue." }]}
          />
        ) : (
          <EmptyState
            eyebrow="Nothing published yet"
            title="No courses are open for enrolment."
            body="Instructors publish a course once its material is ready, so the catalogue is empty for now. Check back soon; new courses appear here as soon as they go live."
            steps={[{ title: "Instructors publish", body: "A course goes live only when it has a description and ready study files." }, { title: "You enrol", body: "One click adds the course to My courses." }, { title: "You study", body: "Read the material and take the quizzes." }]}
          />
        )
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-soft" aria-live="polite">{result.total} {result.total === 1 ? "course" : "courses"}{filtered ? " match" : ""}</p>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.courses.map((c) => <li key={c.id}><CourseCardView c={c} /></li>)}
          </ul>
          {result.pages > 1 && (
            <nav aria-label="Pagination" className="mt-10 flex items-center justify-between gap-4">
              {result.page > 1 ? <Link href={href(result.page - 1)} rel="prev" className={buttonVariants({ variant: "outline", className: "h-10 px-4 text-sm" })}>← Previous</Link> : <span />}
              <span className="text-sm text-ink-soft">Page {result.page} of {result.pages}</span>
              {result.page < result.pages ? <Link href={href(result.page + 1)} rel="next" className={buttonVariants({ variant: "outline", className: "h-10 px-4 text-sm" })}>Next →</Link> : <span />}
            </nav>
          )}
        </>
      )}
    </>
  );
}
