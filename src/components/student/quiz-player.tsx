"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, CloudOff, LoaderCircle } from "lucide-react";
import { saveAttemptAnswer, submitQuizAttempt } from "@/app/(app)/student/courses/[courseId]/quizzes/actions";
import { cn } from "@/lib/utils";

type Q = { id: string; prompt: string; options: { id: string; text: string }[] };
type SaveState = "saved" | "saving" | "offline";
const LETTERS = ["A", "B", "C", "D", "E", "F"];
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function QuizPlayer({ courseId, quizId, attemptId, title, expiresAt, serverNow, questions, saved }: { courseId: string; quizId: string; attemptId: string; title: string; expiresAt: number; serverNow: number; questions: Q[]; saved: Record<string, string> }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(saved);
  const [index, setIndex] = useState(0);
  const [save, setSave] = useState<SaveState>("saved");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [offset] = useState(() => serverNow - Date.now()); // server clock minus local clock: the deadline is the server's, not a local counter
  const left = useCallback(() => Math.max(0, Math.ceil((expiresAt - (Date.now() + offset)) / 1000)), [expiresAt, offset]);
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil((expiresAt - serverNow) / 1000)));
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<Record<string, string>>({});
  const flushing = useRef(false);
  const latest = useRef(answers);
  useEffect(() => { latest.current = answers; }, [answers]);
  const submitted = useRef(false);
  const resultUrl = `/student/courses/${courseId}/quizzes/${quizId}/results/${attemptId}`;

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setError(null);
    dialog.current?.close();
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const res = await submitQuizAttempt(attemptId, latest.current);
        if (res.ok) return router.replace(resultUrl);
        if (res.closed) return router.replace(resultUrl);
        setError(res.error);
        submitted.current = false;
        setSubmitting(false);
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
    submitted.current = false;
    setSubmitting(false);
    setError("We couldn’t reach the server. Your answers are saved here; check your connection and press Submit again.");
  }, [attemptId, resultUrl, router]);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    while (Object.keys(pending.current).length > 0 && !submitted.current) {
      const [qid, oid] = Object.entries(pending.current)[0];
      try {
        const res = await saveAttemptAnswer(attemptId, qid, oid);
        if (!res.ok && res.closed) { void submit(); break; }
        if (!res.ok) throw new Error(res.error);
        if (pending.current[qid] === oid) delete pending.current[qid];
        setSave(Object.keys(pending.current).length ? "saving" : "saved");
      } catch {
        setSave("offline");
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    flushing.current = false;
  }, [attemptId, submit]);

  const choose = (qid: string, oid: string) => {
    setAnswers((a) => ({ ...a, [qid]: oid }));
    pending.current[qid] = oid;
    setSave("saving");
    void flush();
  };

  useEffect(() => {
    const t = setInterval(() => {
      const r = left();
      setRemaining(r);
      if (r === 300) setAnnounce("5 minutes remaining.");
      if (r === 60) setAnnounce("1 minute remaining.");
      if (r === 0) void submit();
    });
    const online = () => void flush();
    window.addEventListener("online", online);
    return () => { clearInterval(t); window.removeEventListener("online", online); };
  }, [submit, flush, left]);

  const q = questions[index];
  const answered = questions.filter((x) => answers[x.id]).length;
  const urgent = remaining <= 60;
  const warn = remaining <= 300;

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 mb-6 border-b border-rule bg-paper/95 px-4 py-3 sm:mx-0 sm:rounded-xl sm:border sm:bg-card sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <p className="eyebrow">Quiz in progress</p>
            <h1 className="truncate font-display text-xl sm:text-2xl">{title}</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-xs text-ink-soft" role="status">
              {save === "saved" && <><CircleCheck className="size-4 text-moss" aria-hidden />Saved</>}
              {save === "saving" && <><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />Saving…</>}
              {save === "offline" && <><CloudOff className="size-4 text-vermilion" aria-hidden />Offline, retrying</>}
            </span>
            <div className={cn("rounded-lg border px-3 py-1.5 text-center", urgent ? "timer-pulse border-vermilion bg-vermilion/10 text-vermilion" : warn ? "border-vermilion/50 text-vermilion" : "border-rule")}>
              <p className="eyebrow !text-[10px]">Time left</p>
              <p className="font-mono text-xl font-medium tabular-nums leading-tight" aria-hidden>{fmt(remaining)}</p>
              <span className="sr-only">{Math.ceil(remaining / 60)} minutes left</span>
            </div>
          </div>
        </div>
        {warn && <p className="mt-2 text-sm font-medium text-vermilion">{urgent ? "Under a minute left. The quiz submits itself at zero." : "Five minutes left."}</p>}
        <p className="sr-only" aria-live="assertive">{announce}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_15rem]">
        <section aria-labelledby="qh" className="min-w-0">
          <p className="eyebrow">Question {index + 1} of {questions.length}</p>
          <h2 id="qh" className="mt-2 text-h3 !leading-snug">{q.prompt}</h2>
          <div role="radiogroup" aria-labelledby="qh" className="mt-6 space-y-3">
            {q.options.map((o, i) => {
              const on = answers[q.id] === o.id;
              return (
                <button key={o.id} type="button" role="radio" aria-checked={on} disabled={submitting} onClick={() => choose(q.id, o.id)}
                  className={cn("flex w-full items-start gap-3 rounded-lg border p-4 text-left text-sm leading-relaxed outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50", on ? "border-ink bg-paper-deep" : "border-rule bg-card hover:border-ink/40")}>
                  <span className={cn("mt-px flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium", on ? "border-ink bg-ink text-paper" : "border-rule")}>{LETTERS[i]}</span>
                  <span className="min-w-0">{o.text}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)} className="h-10 rounded-lg border border-rule px-4 text-sm font-medium hover:bg-paper-deep disabled:opacity-40">← Previous</button>
            {index < questions.length - 1 ? (
              <button type="button" onClick={() => setIndex(index + 1)} className="h-10 rounded-lg bg-ink px-5 text-sm font-medium text-paper hover:bg-ink/90">Next →</button>
            ) : (
              <button type="button" disabled={submitting} onClick={() => dialog.current?.showModal()} className="h-10 rounded-lg bg-vermilion px-5 text-sm font-medium text-paper hover:bg-vermilion/90 disabled:opacity-60">Review and submit</button>
            )}
          </div>
        </section>

        <aside aria-label="Question navigator" className="self-start rounded-xl border border-rule bg-card p-4">
          <p className="eyebrow">{answered} of {questions.length} answered</p>
          <ol className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-5">
            {questions.map((x, i) => (
              <li key={x.id}>
                <button type="button" onClick={() => setIndex(i)} aria-current={i === index ? "step" : undefined} aria-label={`Question ${i + 1}, ${answers[x.id] ? "answered" : "not answered"}`}
                  className={cn("flex h-9 w-full items-center justify-center rounded-md border text-xs font-medium tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/60", i === index ? "border-ink ring-1 ring-ink" : "border-rule", answers[x.id] ? "bg-ink text-paper" : "bg-paper")}>
                  {i + 1}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" disabled={submitting} onClick={() => dialog.current?.showModal()} className="mt-4 h-10 w-full rounded-lg border border-rule text-sm font-medium hover:bg-paper-deep disabled:opacity-60">Submit quiz</button>
        </aside>
      </div>

      {submitting && <p role="status" className="mt-6 flex items-center gap-2 text-sm text-ink-soft"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />Submitting and grading…</p>}
      {error && <p role="alert" className="mt-6 text-sm text-destructive">{error}</p>}

      <dialog ref={dialog} aria-labelledby="sub-t" className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-rule bg-card p-6 text-ink backdrop:bg-ink/40">
        <h2 id="sub-t" className="text-h3">Submit your quiz?</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {answered === questions.length ? "You’ve answered every question." : `${questions.length - answered} ${questions.length - answered === 1 ? "question is" : "questions are"} unanswered and will count as incorrect.`} You can’t change answers after submitting.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className="h-10 rounded-lg border border-rule px-4 text-sm font-medium hover:bg-paper-deep">Keep working</button>
          <button type="button" onClick={() => void submit()} className="h-10 rounded-lg bg-ink px-5 text-sm font-medium text-paper hover:bg-ink/90">Submit now</button>
        </div>
      </dialog>
    </div>
  );
}
