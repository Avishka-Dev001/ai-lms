import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { instructorName, type CourseCard } from "@/lib/catalogue";
import { LEVEL_LABEL } from "@/lib/courses";

export function CourseCardView({ c }: { c: CourseCard }) {
  const n = c._count;
  return (
    <Link href={`/student/courses/${c.id}`} className="group lift flex h-full flex-col rounded-xl border border-rule bg-card p-5 outline-none transition-colors hover:border-ink/40 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {c.enrolled && <Badge variant="secondary">Enrolled</Badge>}
        <span className="eyebrow">{c.category} · {LEVEL_LABEL[c.level]}</span>
      </div>
      <h2 className="mt-4 text-h3 group-hover:underline">{c.title}</h2>
      <p className="mt-1 text-sm text-ink-soft">by {instructorName(c.instructor.name)}</p>
      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-soft">{c.summary}</p>
      <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-rule pt-4 text-xs text-ink-soft" style={{ marginTop: "1.5rem" }}>
        <div><dt>Files</dt><dd className="mt-0.5 text-base font-medium text-ink">{n.materials}</dd></div>
        <div><dt>Quizzes</dt><dd className="mt-0.5 text-base font-medium text-ink">{n.quizzes}</dd></div>
        <div><dt>Students</dt><dd className="mt-0.5 text-base font-medium text-ink">{n.enrollments}</dd></div>
      </dl>
    </Link>
  );
}
