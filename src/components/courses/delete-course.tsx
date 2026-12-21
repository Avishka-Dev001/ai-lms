"use client";

import { useState, useTransition } from "react";
import { deleteCourse } from "@/app/(app)/instructor/courses/actions";
import { Button } from "@/components/ui/button";

/** Two-step confirm: deleting a course also removes its files, so it must never be one click. */
export function DeleteCourse({ courseId, title, fileCount }: { courseId: string; title: string; fileCount: number }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!confirming) {
    return (
      <Button variant="outline" size="lg" className="h-9 px-4 text-sm text-destructive" onClick={() => setConfirming(true)}>
        Delete course
      </Button>
    );
  }
  return (
    <div role="alertdialog" aria-label={`Delete ${title}`} className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
      <p className="text-sm font-medium">Delete “{title}” permanently?</p>
      <p className="mt-1 text-sm text-ink-soft">
        {fileCount > 0 ? `This also deletes ${fileCount} uploaded ${fileCount === 1 ? "file" : "files"} and their extracted text.` : "The course has no files."} This cannot be undone.
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="destructive"
          size="lg"
          className="h-9 px-4 text-sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await deleteCourse(courseId);
              if (res?.error) setError(res.error);
            })
          }
        >
          {pending ? "Deleting…" : "Yes, delete everything"}
        </Button>
        <Button variant="outline" size="lg" className="h-9 px-4 text-sm" disabled={pending} onClick={() => setConfirming(false)}>
          Keep it
        </Button>
      </div>
    </div>
  );
}
