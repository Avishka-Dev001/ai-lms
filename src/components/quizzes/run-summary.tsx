import { AlertTriangle, CircleCheck } from "lucide-react";
import { REJECTION_LABEL } from "@/lib/ai/config";

export type RunView = {
  status: "SUCCEEDED" | "REJECTED" | "FAILED";
  requested: number;
  accepted: number;
  rejected: number;
  failureReason: string | null;
  details: { rejections?: Record<string, number>; input?: { totalChars: number; usedChars: number; truncated: boolean } } | null;
};

/** Outcome of the most recent generation: what passed the verifier, what did not and why. */
export function RunSummary({ run }: { run: RunView }) {
  const rejections = Object.entries(run.details?.rejections ?? {});
  const input = run.details?.input;
  if (run.status === "FAILED" || run.status === "REJECTED") {
    return (
      <section role="status" className="mb-8 rounded-xl border border-destructive/30 bg-destructive/5 p-5 sm:p-6">
        <p className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4 text-destructive" aria-hidden />Last generation added nothing</p>
        <p className="mt-1 text-sm leading-relaxed">{run.failureReason ?? "Nothing was added."} Your existing questions were not changed.</p>
        <Reasons rejections={rejections} />
      </section>
    );
  }
  return (
    <section role="status" className="mb-8 rounded-xl border border-rule bg-card p-5 sm:p-6">
      <p className="flex items-center gap-2 font-medium"><CircleCheck className="size-4 text-moss" aria-hidden />Last generation: {run.accepted} verified{run.rejected > 0 ? `, ${run.rejected} rejected by verifier` : ""}</p>
      <p className="mt-1 text-sm text-ink-soft">Verified questions are in Pending. You still approve each one.{run.accepted < run.requested && ` You asked for ${run.requested}.`}</p>
      {input?.truncated && <p className="mt-2 text-sm text-ink-soft">Your material is long, so about {Math.round((input.usedChars / input.totalChars) * 100)}% of it, sampled evenly from start to end, was sent to the AI.</p>}
      <Reasons rejections={rejections} />
    </section>
  );
}

function Reasons({ rejections }: { rejections: [string, number][] }) {
  if (rejections.length === 0) return null;
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-medium">Why questions were dropped</summary>
      <ul className="mt-2 space-y-1 text-ink-soft">
        {rejections.map(([k, n]) => <li key={k}>{n} × {REJECTION_LABEL[k] ?? k}</li>)}
      </ul>
    </details>
  );
}
