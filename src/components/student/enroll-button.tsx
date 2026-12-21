"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { enrollInCourse } from "@/app/(app)/student/courses/actions";

export function EnrollButton({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => { setError(null); const r = await enrollInCourse(courseId); if (!r.ok) return setError(r.error); router.refresh(); })}
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-6 text-sm font-medium text-paper outline-none hover:bg-ink/90 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      >
        {pending && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
        {pending ? "Enrolling…" : "Enrol in this course"}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
