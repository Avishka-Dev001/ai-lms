"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CourseFormState } from "@/app/(app)/instructor/courses/actions";
import { LEVEL_LABEL } from "@/lib/courses";

type Defaults = { title: string; summary: string; description: string; category: string; level: string };
const EMPTY: Defaults = { title: "", summary: "", description: "", category: "", level: "BEGINNER" };

const fieldClass = "w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";

export function CourseForm({ action, defaults = EMPTY, cancelHref, submitLabel }: { action: (prev: CourseFormState, fd: FormData) => Promise<CourseFormState>; defaults?: Defaults; cancelHref: string; submitLabel: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = { ...defaults, ...state.values };
  const err = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-2xl space-y-6" noValidate>
      {state.error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Field id="title" label="Title" error={err.title} hint="What students will see first. Up to 100 characters.">
        <Input id="title" name="title" defaultValue={v.title} maxLength={100} placeholder="Operating Systems: Processes and Memory" aria-invalid={!!err.title} aria-describedby="title-msg" className="h-10" required />
      </Field>
      <Field id="summary" label="Summary" error={err.summary} hint="One or two sentences for the course card. Up to 200 characters.">
        <textarea id="summary" name="summary" defaultValue={v.summary} maxLength={200} rows={2} aria-invalid={!!err.summary} aria-describedby="summary-msg" className={fieldClass} required />
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="category" label="Category" error={err.category} hint="A subject area, e.g. Computer Science.">
          <Input id="category" name="category" defaultValue={v.category} maxLength={40} aria-invalid={!!err.category} aria-describedby="category-msg" className="h-10" required />
        </Field>
        <Field id="level" label="Level" error={err.level} hint="Who the material is pitched at.">
          <select id="level" name="level" defaultValue={v.level} aria-describedby="level-msg" className={`${fieldClass} h-10`}>
            {Object.entries(LEVEL_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="description" label="Description" error={err.description} hint="What the course covers and what students will be able to do. Up to 4,000 characters.">
        <textarea id="description" name="description" defaultValue={v.description} maxLength={4000} rows={8} aria-invalid={!!err.description} aria-describedby="description-msg" className={fieldClass} required />
      </Field>
      <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-6">
        <Button type="submit" size="lg" className="h-10 px-5 text-sm" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg", className: "h-10 px-5 text-sm" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <p id={`${id}-msg`} className={error ? "text-sm text-destructive" : "text-xs text-ink-soft"} role={error ? "alert" : undefined}>
        {error ?? hint}
      </p>
    </div>
  );
}
