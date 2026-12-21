"use client";

import { useActionState, useState } from "react";
import { BookOpenCheck, GraduationCap, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { chooseRole, type ChooseRoleState } from "./actions";

const OPTIONS = [
  {
    value: "INSTRUCTOR",
    title: "Instructor",
    icon: BookOpenCheck,
    tagline: "I teach, and I have material to turn into quizzes.",
    can: [
      "Create and publish courses",
      "Upload PDF, DOC and DOCX study material",
      "Generate quizzes with AI, then edit and approve each question",
      "See enrolments and student scores",
    ],
  },
  {
    value: "STUDENT",
    title: "Student",
    icon: GraduationCap,
    tagline: "I’m here to learn and test myself.",
    can: [
      "Browse published courses and enrol",
      "Read and download course material",
      "Take timed quizzes with shuffled questions",
      "Review scores and the source behind every answer",
    ],
  },
] as const;

export function RolePicker() {
  const [state, action, pending] = useActionState<ChooseRoleState, FormData>(chooseRole, {});
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <form action={action} className="space-y-8">
      <fieldset disabled={pending} className="grid gap-5 md:grid-cols-2">
        <legend className="sr-only">Choose your role</legend>
        {OPTIONS.map((o) => (
          <label
            key={o.value}
            className={cn(
              "relative flex cursor-pointer flex-col rounded-xl border bg-card p-6 transition-colors sm:p-8",
              "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
              selected === o.value ? "border-ink shadow-[inset_0_0_0_1px_var(--ink)]" : "border-rule hover:border-ink-soft",
            )}
          >
            <input
              type="radio"
              name="role"
              value={o.value}
              className="sr-only"
              checked={selected === o.value}
              onChange={() => setSelected(o.value)}
              required
            />
            <o.icon className="size-7 text-vermilion" aria-hidden />
            <span className="mt-5 font-display text-3xl">{o.title}</span>
            <span className="mt-1 text-ink-soft">{o.tagline}</span>
            <ul className="mt-6 space-y-2.5 border-t border-rule pt-5 text-sm">
              {o.can.map((c) => (
                <li key={c} className="flex gap-3">
                  <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-ink" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
            <span
              aria-hidden
              className={cn(
                "absolute right-5 top-5 grid size-5 place-items-center rounded-full border",
                selected === o.value ? "border-ink bg-ink" : "border-rule",
              )}
            >
              {selected === o.value && <span className="size-1.5 rounded-full bg-paper" />}
            </span>
          </label>
        ))}
      </fieldset>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="flex flex-col gap-4 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-sm text-ink-soft">
          This is a one-time choice and can’t be changed later, because each role sees different parts of a course.
        </p>
        <Button type="submit" size="lg" className="h-11 px-6 text-base" disabled={!selected || pending}>
          {pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {pending ? "Setting up…" : "Continue"}
        </Button>
      </div>
    </form>
  );
}
