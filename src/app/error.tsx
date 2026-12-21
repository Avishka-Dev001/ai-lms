"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page flex flex-col items-start gap-5 py-24">
      <p className="eyebrow text-vermilion">Something went wrong</p>
      <h1 className="text-h1">That page didn’t load.</h1>
      <p className="max-w-md text-ink-soft">
        The problem is on our side, not yours. Try again, and if it keeps happening, come back in a few minutes.
      </p>
      {error.digest && <p className="text-xs text-ink-soft">Reference: {error.digest}</p>}
      <Button size="lg" className="h-10 px-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
