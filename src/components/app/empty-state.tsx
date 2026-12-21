import { DitherArt, type ArtVariant } from "@/components/dither/dither";

export type EmptyStep = { title: string; body: string };

/** Designed empty state: says what lives here, why it is empty, and what happens first. */
export function EmptyState({ eyebrow, title, body, steps, art = "docs" }: { eyebrow: string; title: string; body: string; steps: EmptyStep[]; art?: ArtVariant }) {
  return (
    <section className="fade-up rounded-xl border border-dashed border-ink-soft/40 bg-card p-6 sm:p-9">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-vermilion">{eyebrow}</p>
          <h2 className="mt-3 text-h2">{title}</h2>
          <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">{body}</p>
        </div>
        <DitherArt variant={art} className="hidden h-20 w-[6.5rem] sm:block" />
      </div>
      <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-rule bg-rule md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="bg-paper p-5">
            <span className="font-display text-3xl text-vermilion">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="mt-2 !font-sans text-sm font-medium">{s.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
