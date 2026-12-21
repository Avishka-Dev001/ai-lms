import { DitherCanvas } from "@/components/dither/dither-canvas";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

function SpecimenQuestion() {
  const options = [
    "It removes all redundancy from the table",
    "A non-key attribute depends on another non-key attribute",
    "A table has more than one candidate key",
    "A foreign key references a missing row",
  ];
  return (
    <figure className="relative rounded-xl border border-rule bg-card shadow-[0_1px_0_var(--rule),0_24px_48px_-28px_oklch(0.3_0.03_60/0.35)]">
      <figcaption className="flex items-center justify-between border-b border-rule px-5 py-3">
        <span className="eyebrow">Example · 4 of 12</span>
        <span className="whitespace-nowrap rounded-full border border-rule px-2.5 py-0.5 text-xs text-ink-soft">Approved by instructor</span>
      </figcaption>
      <div className="space-y-5 p-5 sm:p-6">
        <p className="font-display text-2xl leading-snug sm:text-[1.7rem]">
          In Third Normal Form, which situation counts as a transitive dependency?
        </p>
        <ul className="space-y-2.5" role="list">
          {options.map((o, i) => (
            <li
              key={o}
              className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
                i === 1 ? "border-ink bg-paper" : "border-rule"
              }`}
            >
              <span className="mt-px font-medium text-ink-soft">{String.fromCharCode(65 + i)}</span>
              <span>{o}</span>
            </li>
          ))}
        </ul>
        <div className="rounded-lg bg-paper-deep p-4">
          <p className="eyebrow text-vermilion">Source · DBMS Unit 3.pdf, page 14</p>
          <blockquote className="mt-2 text-sm leading-relaxed text-ink">
            “A relation is in 3NF when no{" "}
            <mark className="bg-vermilion/20 px-0.5 text-ink">non-key attribute is functionally dependent on another non-key attribute</mark>
            ; such a chain is a transitive dependency.”
          </blockquote>
        </div>
      </div>
    </figure>
  );
}

export function Hero() {
  return (
    <section className="border-b border-rule">
      <div className="container-page grid items-center gap-14 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="eyebrow print-label">Learning management · for courses you write yourself</p>
          <h1 className="mt-5 text-display">
            Your notes go in.
            <br />
            <em className="text-vermilion">Quizzes with citations</em> come out.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            Upload a PDF or Word document, let Gemini draft multiple-choice questions from it, then review every one
            before a student sees it. Each question carries the exact passage it came from.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/sign-up" className={buttonVariants({ size: "lg", className: "h-11 px-5 text-base" })}>
              Create a free account
              <ArrowRight data-icon="inline-end" />
            </Link>
            <Link
              href="/#how-it-works"
              className={buttonVariants({ variant: "outline", size: "lg", className: "h-11 px-5 text-base" })}
            >
              See how it works
            </Link>
          </div>
          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-rule pt-6">
            {[
              ["PDF, DOC, DOCX", "accepted formats"],
              ["Every question", "reviewed by a human"],
              ["Server-side", "scoring and timing"],
            ].map(([a, b]) => (
              <div key={a}>
                <dt className="text-sm font-medium">{a}</dt>
                <dd className="mt-1 text-xs text-ink-soft">{b}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="space-y-5">
          <DitherCanvas variant="flow" accent="vermilion" aspect="16 / 7" className="rounded-xl border border-rule bg-paper-deep" />
          <SpecimenQuestion />
        </div>
      </div>
    </section>
  );
}
