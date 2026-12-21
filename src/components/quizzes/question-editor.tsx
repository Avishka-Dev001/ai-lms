"use client";

import { useId, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";

export type EditorValues = { prompt: string; options: string[]; correctIndex: number; explanation: string; sourceExcerpt?: string };
const LETTERS = ["A", "B", "C", "D"];
const fieldClass = "mt-1.5 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40";

/** Shared by inline editing and "Add question". The server validates again; this only guides. */
export function QuestionEditor({ initial, withQuote, submitLabel, onSubmit, onCancel }: { initial: EditorValues; withQuote?: boolean; submitLabel: string; onSubmit: (v: EditorValues) => Promise<{ ok: boolean; error?: string }>; onCancel: () => void }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const uid = useId();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const res = await onSubmit(v);
          if (!res.ok) setError(res.error ?? "Could not save.");
        });
      }}
    >
      <div>
        <label htmlFor={`${uid}-p`} className="eyebrow">Question</label>
        <textarea id={`${uid}-p`} rows={2} maxLength={400} value={v.prompt} onChange={(e) => setV({ ...v, prompt: e.target.value })} className={fieldClass} />
      </div>
      <fieldset>
        <legend className="eyebrow">Options · select the correct one</legend>
        <div className="mt-1.5 space-y-2">
          {v.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name={`${uid}-c`} aria-label={`Option ${LETTERS[i]} is correct`} checked={v.correctIndex === i} onChange={() => setV({ ...v, correctIndex: i })} className="size-4 shrink-0 accent-[var(--moss)]" />
              <span className="w-4 text-sm font-medium text-ink-soft" aria-hidden>{LETTERS[i]}</span>
              <Input aria-label={`Option ${LETTERS[i]}`} value={o} maxLength={200} onChange={(e) => setV({ ...v, options: v.options.map((x, j) => (j === i ? e.target.value : x)) })} />
            </div>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`${uid}-e`} className="eyebrow">Explanation</label>
        <textarea id={`${uid}-e`} rows={2} maxLength={700} value={v.explanation} onChange={(e) => setV({ ...v, explanation: e.target.value })} className={fieldClass} />
      </div>
      {withQuote && (
        <div>
          <label htmlFor={`${uid}-s`} className="eyebrow">Source quote <span className="normal-case tracking-normal text-ink-soft">(optional, must appear word for word in the material)</span></label>
          <textarea id={`${uid}-s`} rows={2} maxLength={600} value={v.sourceExcerpt ?? ""} onChange={(e) => setV({ ...v, sourceExcerpt: e.target.value })} className={fieldClass} />
        </div>
      )}
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="inline-flex h-9 items-center rounded-lg bg-ink px-4 text-sm font-medium text-paper outline-none hover:bg-ink/85 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50">{pending ? "Saving…" : submitLabel}</button>
        <button type="button" disabled={pending} onClick={onCancel} className="inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium hover:bg-paper-deep">Cancel</button>
      </div>
    </form>
  );
}
