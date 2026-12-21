"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateQuizSettings } from "@/app/(app)/instructor/courses/[courseId]/quizzes/actions";
import { MAX_DURATION, MIN_DURATION } from "@/lib/publishing";

export function QuizSettings({ quizId, durationMinutes, passPercentage, locked }: { quizId: string; durationMinutes: number; passPercentage: number; locked: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const field = "mt-1.5 h-9 w-28 rounded-lg border border-rule bg-paper px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";
  return (
    <form
      className="mb-8 flex flex-wrap items-end gap-x-6 gap-y-3 rounded-xl border border-rule bg-card p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const res = await updateQuizSettings(quizId, { durationMinutes: Number(f.get("duration")), passPercentage: Number(f.get("pass")) });
          setMsg(res.ok ? { ok: true, text: "Saved." } : { ok: false, text: res.error });
          if (res.ok) router.refresh();
        });
      }}
    >
      <div>
        <p className="eyebrow">Quiz settings</p>
        <p className="mt-1 text-sm text-ink-soft">{locked ? "Locked while the quiz is published or attempted." : "Students are timed; the server enforces the limit."}</p>
      </div>
      <label className="flex flex-col text-sm font-medium">Time limit (min)
        <input name="duration" type="number" inputMode="numeric" min={MIN_DURATION} max={MAX_DURATION} step={1} defaultValue={durationMinutes} disabled={locked || pending} required className={field} />
      </label>
      <label className="flex flex-col text-sm font-medium">Pass mark (%)
        <input name="pass" type="number" inputMode="numeric" min={1} max={100} step={1} defaultValue={passPercentage} disabled={locked || pending} required className={field} />
      </label>
      {!locked && <button type="submit" disabled={pending} className="h-9 rounded-lg border border-rule px-4 text-sm font-medium hover:bg-paper-deep disabled:opacity-50">{pending ? "Saving…" : "Save settings"}</button>}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`basis-full text-sm ${msg.ok ? "text-moss" : "text-destructive"}`}>{msg.text}</p>}
    </form>
  );
}
