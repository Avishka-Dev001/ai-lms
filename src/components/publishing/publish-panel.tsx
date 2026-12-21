"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CircleCheck, CircleDashed, LoaderCircle } from "lucide-react";
import { setCoursePublished } from "@/app/(app)/instructor/courses/actions";
import { setQuizPublished } from "@/app/(app)/instructor/courses/[courseId]/quizzes/actions";
import type { CheckItem } from "@/lib/publishing";
import { cn } from "@/lib/utils";

const COPY = {
  course: { noun: "course", live: "Visible in the student catalogue.", hidden: "Only you can see this course.", unpublish: "Unpublishing hides the course from the catalogue and from students who are already enrolled. Enrolments are kept and return when you publish again." },
  quiz: { noun: "quiz", live: "Enrolled students can see this quiz. Its questions are locked.", hidden: "Students cannot see this quiz yet.", unpublish: "Unpublishing hides the quiz from students and unlocks its questions, unless a student has already attempted it." },
} as const;

export function PublishPanel({ kind, id, published, items, locked }: { kind: "course" | "quiz"; id: string; published: boolean; items: CheckItem[]; locked?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const copy = COPY[kind];
  const ready = items.every((i) => i.ok);

  const run = (publish: boolean) =>
    start(async () => {
      setError(null);
      const res = await (kind === "course" ? setCoursePublished(id, publish) : setQuizPublished(id, publish));
      if (!res.ok) return setError(res.error);
      setConfirming(false);
      router.refresh();
    });

  return (
    <section aria-labelledby={`publish-${kind}`} className="mb-8 rounded-xl border border-rule bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="eyebrow">{published ? "Published" : "Draft"}</p>
          <h2 id={`publish-${kind}`} className="mt-1 text-h3">{published ? `This ${copy.noun} is live.` : `Publish this ${copy.noun}`}</h2>
          <p className="mt-1 text-sm text-ink-soft">{published ? copy.live : copy.hidden}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {published ? (
            confirming ? (
              <>
                <button type="button" disabled={pending} onClick={() => run(false)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-destructive/10 px-3.5 text-sm font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50">
                  {pending && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
                  {pending ? "Unpublishing…" : "Confirm unpublish"}
                </button>
                <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="h-9 rounded-lg px-3.5 text-sm font-medium hover:bg-paper-deep">Cancel</button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="h-9 rounded-lg border border-rule px-3.5 text-sm font-medium hover:bg-paper-deep">Unpublish</button>
            )
          ) : (
            <button type="button" disabled={!ready || pending} onClick={() => run(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-medium text-paper hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-45">
              {pending && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
              {pending ? "Publishing…" : `Publish ${copy.noun}`}
            </button>
          )}
        </div>
      </div>

      {confirming && <p className="mt-3 text-sm leading-relaxed text-ink-soft">{copy.unpublish}</p>}
      {locked && <p className="mt-3 text-sm leading-relaxed text-ink-soft">{locked}</p>}

      {!published && (
        <ul className="mt-4 divide-y divide-rule border-t border-rule" aria-label="Publish checklist">
          {items.map((i) => (
            <li key={i.id} className="flex gap-3 py-3 text-sm">
              {i.ok ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-moss" aria-hidden /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-vermilion" aria-hidden />}
              <div>
                <p className={cn("font-medium", i.ok ? "text-ink" : "text-ink")}>{i.label}<span className="sr-only">{i.ok ? " (done)" : " (missing)"}</span></p>
                {!i.ok && <p className="mt-0.5 text-ink-soft">{i.hint}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  );
}
