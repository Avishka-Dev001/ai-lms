"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import type { Difficulty } from "@/lib/ai/config";
import { GenerateOptions, startGeneration } from "./generate-options";

/** Adds NEW pending questions to this quiz. Existing questions are never touched. */
export function GenerateMore({ quizId, disabled, label = "Generate more", defaultOpen = false }: { quizId: string; disabled: boolean; label?: string; defaultOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div>
      <button type="button" disabled={disabled} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-medium text-paper outline-none hover:bg-ink/85 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50">
        <Sparkles className="size-4" aria-hidden />
        {label}
      </button>
      {open && !disabled && (
        <div className="mt-4 rounded-xl border border-rule bg-card p-5 sm:p-6">
          <GenerateOptions count={count} difficulty={difficulty} onCount={setCount} onDifficulty={setDifficulty} />
          <p className="mt-4 text-xs text-ink-soft">New questions are added to Pending. Approved and edited questions are never changed.</p>
          {error && <p role="alert" className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">{error}</p>}
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const failed = await startGeneration(quizId, count, difficulty);
                if (failed) return setError(failed);
                setOpen(false);
                router.refresh();
              })
            }
            className="mt-4 inline-flex h-10 items-center rounded-lg bg-vermilion px-5 text-sm font-medium text-paper outline-none hover:bg-vermilion/90 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            {pending ? "Starting…" : `Generate ${count}`}
          </button>
        </div>
      )}
    </div>
  );
}
