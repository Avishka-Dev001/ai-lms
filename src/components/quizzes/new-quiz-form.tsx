"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle } from "lucide-react";
import { createQuiz } from "@/app/(app)/instructor/courses/[courseId]/quizzes/actions";
import { Input } from "@/components/ui/input";
import type { Difficulty } from "@/lib/ai/config";
import { cn } from "@/lib/utils";
import { GenerateOptions, startGeneration } from "./generate-options";

export type PickableMaterial = { id: string; title: string; words: number; pages: number | null; flagged: boolean };

export function NewQuizForm({ courseId, materials }: { courseId: string; materials: PickableMaterial[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>(materials.length === 1 ? [materials[0].id] : []);
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [error, setError] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const base = `/instructor/courses/${courseId}`;
  const words = materials.filter((m) => picked.includes(m.id)).reduce((n, m) => n + m.words, 0);

  const submit = () =>
    start(async () => {
      setError(null);
      const name = title.trim() || `Quiz from ${materials.find((m) => m.id === picked[0])?.title ?? "material"}`.slice(0, 100);
      const made = await createQuiz({ courseId, title: name, materialIds: picked });
      if (!made.ok) return setError(made.error);
      const failed = await startGeneration(made.quizId, count, difficulty);
      if (failed) {
        setDraftId(made.quizId);
        return setError(failed);
      }
      router.push(`${base}/quizzes/${made.quizId}`);
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (picked.length > 0 && !pending) submit();
      }}
      className="space-y-10"
    >
      <div className="max-w-xl">
        <label htmlFor="quiz-title" className="eyebrow">Quiz title</label>
        <Input id="quiz-title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="Leave empty to name it after the first file" className="mt-2 h-11" />
      </div>

      <fieldset>
        <legend className="eyebrow">1 · Material <span className="normal-case tracking-normal text-ink-soft">({picked.length} selected{picked.length > 0 && ` · ${words.toLocaleString()} words`})</span></legend>
        <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
          {materials.map((m) => (
            <li key={m.id}>
              <label className={cn("flex cursor-pointer items-start gap-3 p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring/60", picked.includes(m.id) ? "bg-paper-deep/70" : "hover:bg-paper-deep/40")}>
                <input type="checkbox" className="mt-1 size-4 accent-[var(--vermilion)]" checked={picked.includes(m.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, m.id] : p.filter((x) => x !== m.id)))} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{m.title}</span>
                  <span className="mt-0.5 block text-xs text-ink-soft">{m.words.toLocaleString()} words{m.pages != null && ` · ${m.pages} ${m.pages === 1 ? "page" : "pages"}`}</span>
                  {m.flagged && (
                    <span className="mt-1.5 flex items-center gap-1.5 text-xs text-vermilion">
                      <AlertTriangle className="size-3.5" aria-hidden />
                      Contains AI-instruction text. It is treated as plain content and cannot steer the quiz.
                    </span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div>
        <p className="eyebrow mb-4">2 · Questions</p>
        <GenerateOptions count={count} difficulty={difficulty} onCount={setCount} onDifficulty={setDifficulty} />
      </div>

      {error && (
        <div role="alert" className="max-w-xl rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm leading-relaxed">
          <p>{error}</p>
          {draftId && <Link href={`${base}/quizzes/${draftId}`} className="mt-1 inline-block font-medium underline underline-offset-2">Open the draft quiz</Link>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending || picked.length === 0} className="inline-flex h-11 items-center rounded-lg bg-ink px-6 text-sm font-medium text-paper outline-none hover:bg-ink/85 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? "Starting…" : `Generate ${count} questions`}
        </button>
        <Link href={`${base}?tab=quizzes`} className="text-sm text-ink-soft hover:text-ink">Cancel</Link>
        {picked.length === 0 && <span className="text-sm text-ink-soft">Select at least one file.</span>}
      </div>
    </form>
  );
}
