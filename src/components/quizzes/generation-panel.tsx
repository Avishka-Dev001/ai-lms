"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { PHASES } from "@/lib/ai/config";
import { DitherProgress } from "@/components/dither/dither";
import { cn } from "@/lib/utils";

type Status = { status: "RUNNING" | "SUCCEEDED" | "REJECTED" | "FAILED"; phase: string | null };

/** Live progress of one generation run. The work runs on the server, so closing the tab does not stop it; reopening the quiz resumes this view. */
export function GenerationPanel({ runId, initialPhase, requested }: { runId: string; initialPhase: string | null; requested: number }) {
  const router = useRouter();
  const [phase, setPhase] = useState(initialPhase ?? "reading");
  const [lost, setLost] = useState(false);

  useEffect(() => {
    let misses = 0;
    let stopped = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/generations/${runId}`, { cache: "no-store" });
        if (!res.ok) throw new Error("bad status");
        const s = (await res.json()) as Status;
        misses = 0;
        setLost(false);
        if (s.status !== "RUNNING") {
          stopped = true;
          clearInterval(timer);
          router.refresh();
        } else if (s.phase) setPhase(s.phase);
      } catch {
        if (++misses >= 4) setLost(true);
      }
    };
    const timer = setInterval(() => !stopped && void tick(), 1500);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [runId, router]);

  const current = Math.max(0, PHASES.findIndex((p) => p.id === phase));
  return (
    <section aria-live="polite" className="mb-8 rounded-xl border border-rule bg-card p-5 sm:p-7">
      <p className="eyebrow text-vermilion">Generating {requested} {requested === 1 ? "question" : "questions"}</p>
      <h2 className="mt-2 text-h3">Writing and checking questions…</h2>
      <DitherProgress className="mt-5" value={((current + 0.5) / PHASES.length) * 100} indeterminate label="Generation progress" />
      <ol className="mt-5 grid gap-3 sm:grid-cols-4">
        {PHASES.map((p, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={p.id} className={cn("rounded-lg border p-3 text-sm transition-colors", active ? "border-vermilion/50 bg-vermilion/5" : done ? "border-rule bg-paper" : "border-rule bg-paper text-ink-soft/70")}>
              <span className="flex items-center gap-2 font-medium">
                {done ? <Check className="size-4 text-moss" aria-hidden /> : active ? <LoaderCircle className="size-4 animate-spin text-vermilion motion-reduce:animate-none" aria-hidden /> : <span className="size-4 rounded-full border border-rule" aria-hidden />}
                <span className={active ? "text-ink" : undefined}>{p.label}</span>
              </span>
              <span className="sr-only">{done ? "Done" : active ? "In progress" : "Waiting"}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-sm text-ink-soft">{lost ? "Connection lost. The work continues on the server; reload this page in a moment to see the result." : "This usually takes under a minute. You can leave this page; the questions will be waiting in the review queue."}</p>
    </section>
  );
}
