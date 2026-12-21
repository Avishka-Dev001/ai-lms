"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { addQuestion } from "@/app/(app)/instructor/courses/[courseId]/quizzes/actions";
import { QuestionEditor } from "./question-editor";

export function AddQuestion({ quizId }: { quizId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rule bg-card px-4 text-sm font-medium outline-none hover:bg-paper-deep focus-visible:ring-3 focus-visible:ring-ring/50">
        <Plus className="size-4" aria-hidden />
        Add question
      </button>
      {open && (
        <div className="mt-4 rounded-xl border border-rule bg-card p-5 sm:p-6">
          <p className="mb-4 text-xs text-ink-soft">Questions you write are saved as Approved, since you are the reviewer.</p>
          <QuestionEditor
            initial={{ prompt: "", options: ["", "", "", ""], correctIndex: 0, explanation: "", sourceExcerpt: "" }}
            withQuote
            submitLabel="Add question"
            onCancel={() => setOpen(false)}
            onSubmit={async (v) => {
              const res = await addQuestion(quizId, v);
              if (res.ok) {
                setOpen(false);
                router.push(`?view=approved`);
                router.refresh();
              }
              return res.ok ? { ok: true } : { ok: false, error: res.error };
            }}
          />
        </div>
      )}
    </div>
  );
}
