"use client";

import { COUNT_OPTIONS, DIFFICULTIES, DIFFICULTY_HINT, DIFFICULTY_LABEL, type Difficulty } from "@/lib/ai/config";
import { cn } from "@/lib/utils";

function Segmented<T extends string | number>({ legend, value, options, onChange }: { legend: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-2">{legend}</legend>
      <div className="inline-flex flex-wrap gap-1 rounded-lg border border-rule bg-paper p-1">
        {options.map((o) => (
          <label key={String(o.value)} className={cn("cursor-pointer rounded-md px-4 py-2 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/60", value === o.value ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-deep hover:text-ink")}>
            <input type="radio" name={legend} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Fixed choices only: no free text can ever reach the model. */
export function GenerateOptions({ count, difficulty, onCount, onDifficulty }: { count: number; difficulty: Difficulty; onCount: (n: number) => void; onDifficulty: (d: Difficulty) => void }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Segmented legend="Questions" value={count} options={COUNT_OPTIONS.map((n) => ({ value: n as number, label: String(n) }))} onChange={onCount} />
      <div>
        <Segmented legend="Difficulty" value={difficulty} options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))} onChange={onDifficulty} />
        <p className="mt-2 text-xs text-ink-soft">{DIFFICULTY_HINT[difficulty]}</p>
      </div>
    </div>
  );
}

/** POSTs to the generate route; returns an error message or null. */
export async function startGeneration(quizId: string, count: number, difficulty: Difficulty): Promise<string | null> {
  try {
    const res = await fetch(`/api/quizzes/${quizId}/generate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count, difficulty }) });
    if (res.status === 202) return null;
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return body?.error ?? "Generation could not be started. Please try again.";
  } catch {
    return "Could not reach the server. Check your connection and try again.";
  }
}
