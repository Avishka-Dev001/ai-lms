"use client";

import { Button } from "@/components/ui/button";

export default function CoursesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 sm:p-9">
      <p className="eyebrow text-destructive">Something went wrong</p>
      <h2 className="mt-3 text-h2">This part of your courses didn’t load.</h2>
      <p className="mt-3 max-w-xl text-ink-soft">Nothing was lost. Try again, and if it keeps happening, come back in a few minutes.</p>
      {error.digest && <p className="mt-2 text-xs text-ink-soft">Reference: {error.digest}</p>}
      <Button size="lg" className="mt-5 h-10 px-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
