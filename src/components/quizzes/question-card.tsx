"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, CircleCheck, LoaderCircle, RotateCcw, X } from "lucide-react";
import { setQuestionStatus, updateQuestion } from "@/app/(app)/instructor/courses/[courseId]/quizzes/actions";
import { DIFFICULTY_LABEL, type Difficulty } from "@/lib/ai/config";
import { cn } from "@/lib/utils";
import { QuestionEditor } from "./question-editor";

export type QuestionView = {
  id: string;
  prompt: string;
  explanation: string;
  sourceExcerpt: string;
  difficulty: Difficulty;
  status: "PENDING" | "APPROVED" | "REJECTED";
  origin: "AI" | "MANUAL";
  edited: boolean;
  options: { text: string; isCorrect: boolean }[];
};

const LETTERS = ["A", "B", "C", "D"];
const btn = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

export function QuestionCard({ q, index, locked = false }: { q: QuestionView; index: number; locked?: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [regenerating, setRegenerating] = useState(false);
  const canRegenerate = q.origin === "AI" && !q.edited && q.status !== "APPROVED";
  const busy = pending || regenerating;

  const move = (status: QuestionView["status"]) =>
    start(async () => {
      setError(null);
      const res = await setQuestionStatus(q.id, status);
      if (!res.ok) return setError(res.error);
      router.refresh();
    });

  const regenerate = async () => {
    setError(null);
    setRegenerating(true);
    try {
      const res = await fetch(`/api/questions/${q.id}/regenerate`, { method: "POST" });
      if (!res.ok) setError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Could not regenerate this question.");
      else router.refresh();
    } catch {
      setError("Could not reach the server. The original question was kept.");
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <article aria-label={`Question ${index}`} className={cn("rounded-xl border bg-card transition-opacity", q.status === "REJECTED" ? "border-rule opacity-80" : "border-rule", busy && "opacity-60")}>
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
            <span className="font-display text-2xl leading-none text-vermilion">{String(index).padStart(2, "0")}</span>
            <span>{DIFFICULTY_LABEL[q.difficulty]}</span>
            <span>{q.origin === "MANUAL" ? "Written by you" : q.edited ? "AI draft, edited by you" : "AI draft"}</span>
          </div>
          {editing ? (
            <QuestionEditor
              initial={{ prompt: q.prompt, options: q.options.map((o) => o.text), correctIndex: Math.max(0, q.options.findIndex((o) => o.isCorrect)), explanation: q.explanation }}
              submitLabel={q.status === "APPROVED" ? "Save and send back to Pending" : "Save changes"}
              onCancel={() => setEditing(false)}
              onSubmit={async (v) => {
                const res = await updateQuestion(q.id, v);
                if (res.ok) {
                  setEditing(false);
                  router.refresh();
                }
                return res.ok ? { ok: true } : { ok: false, error: res.error };
              }}
            />
          ) : (
            <>
              <h3 className="!font-sans text-base font-medium leading-snug sm:text-lg">{q.prompt}</h3>
              <ol className="mt-4 space-y-2">
                {q.options.map((o, i) => (
                  <li key={i} className={cn("flex items-start gap-3 rounded-lg border px-3 py-2 text-sm", o.isCorrect ? "border-moss/40 bg-moss/5" : "border-rule")}>
                    <span className="mt-px w-4 shrink-0 font-medium text-ink-soft" aria-hidden>{LETTERS[i]}</span>
                    <span className="min-w-0 flex-1 break-words">{o.text}</span>
                    {o.isCorrect && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-moss">
                        <CircleCheck className="size-4" aria-hidden />
                        Correct
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-sm leading-relaxed text-ink-soft"><span className="font-medium text-ink">Why: </span>{q.explanation}</p>
            </>
          )}
        </div>
        <aside aria-label="Source quote" className="self-start rounded-lg border border-rule bg-paper p-4">
          <p className="eyebrow">Source quote</p>
          {q.sourceExcerpt ? (
            <>
              <blockquote className="mt-2 border-l-2 border-vermilion pl-3 text-sm leading-relaxed">{q.sourceExcerpt}</blockquote>
              {q.origin === "AI" && <p className="mt-2 text-xs text-moss">Verified word for word in your material.</p>}
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">No source quote. You wrote this question yourself.</p>
          )}
        </aside>
      </div>

      {!editing && !locked && (
        <div className="flex flex-wrap items-center gap-2 border-t border-rule px-5 py-3 sm:px-6">
          {q.status === "PENDING" && (
            <>
              <button type="button" disabled={busy} onClick={() => move("APPROVED")} className={cn(btn, "bg-moss text-paper hover:bg-moss/90")}>
                <Check className="size-4" aria-hidden />
                Approve
              </button>
              <button type="button" disabled={busy} onClick={() => move("REJECTED")} className={cn(btn, "border border-rule hover:bg-paper-deep")}>
                <X className="size-4" aria-hidden />
                Reject
              </button>
            </>
          )}
          {q.status === "APPROVED" && (
            <>
              <button type="button" disabled={busy} onClick={() => move("PENDING")} className={cn(btn, "border border-rule hover:bg-paper-deep")}>Move to Pending</button>
              <button type="button" disabled={busy} onClick={() => move("REJECTED")} className={cn(btn, "border border-rule hover:bg-paper-deep")}>Reject</button>
            </>
          )}
          {q.status === "REJECTED" && (
            <button type="button" disabled={busy} onClick={() => move("PENDING")} className={cn(btn, "border border-rule hover:bg-paper-deep")}>
              <RotateCcw className="size-4" aria-hidden />
              Restore to Pending
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => setEditing(true)} className={cn(btn, "hover:bg-paper-deep")}>Edit</button>
          {canRegenerate && (
            <button type="button" disabled={busy} onClick={regenerate} className={cn(btn, "hover:bg-paper-deep")}>
              {regenerating && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
              {regenerating ? "Regenerating…" : "Regenerate"}
            </button>
          )}
          {error && <p role="alert" className="basis-full text-sm text-destructive">{error}</p>}
        </div>
      )}
    </article>
  );
}
