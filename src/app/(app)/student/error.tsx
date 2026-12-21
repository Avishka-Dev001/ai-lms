"use client";

export default function StudentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section role="alert" className="max-w-xl">
      <p className="eyebrow text-vermilion">Something went wrong</p>
      <h1 className="mt-3 text-h1">We couldn’t load this page.</h1>
      <p className="mt-3 leading-relaxed text-ink-soft">It’s usually a brief connection problem. Nothing you did was lost.</p>
      <button type="button" onClick={reset} className="mt-6 h-10 rounded-lg bg-ink px-5 text-sm font-medium text-paper hover:bg-ink/90">Try again</button>
    </section>
  );
}
