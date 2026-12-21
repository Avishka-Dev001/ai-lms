/** Pure publish rules (no DB), shared by server actions and the checklist UI. */
export const MIN_DURATION = 1;
export const MAX_DURATION = 180;
export const MIN_DESCRIPTION = 50;

export type CheckItem = { id: string; label: string; ok: boolean; hint: string };

export const validDuration = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= MIN_DURATION && (n as number) <= MAX_DURATION;

export function courseChecklist(input: { description: string; readyMaterials: number }): CheckItem[] {
  const len = input.description.trim().length;
  return [
    { id: "description", label: `A description of at least ${MIN_DESCRIPTION} characters`, ok: len >= MIN_DESCRIPTION, hint: `Yours has ${len}. Students read this before they enrol; use Edit details.` },
    { id: "material", label: "At least one study file marked Ready", ok: input.readyMaterials > 0, hint: "Upload a PDF, DOC or DOCX in Materials and wait until it is Ready." },
  ];
}

export function quizChecklist(input: { approved: number; durationMinutes: number }): CheckItem[] {
  return [
    { id: "approved", label: "At least one approved question", ok: input.approved > 0, hint: "Approve questions from the Pending tab. Only approved questions are ever shown to students." },
    { id: "duration", label: `A time limit between ${MIN_DURATION} and ${MAX_DURATION} minutes`, ok: validDuration(input.durationMinutes), hint: "Set the time limit in the quiz settings below." },
  ];
}

export const allOk = (items: CheckItem[]) => items.every((i) => i.ok);

/**
 * A quiz's questions are frozen while it is PUBLISHED or once any student attempt exists, so a student's
 * score can never change under them. Put this inside every quiz-content write's `where`.
 */
export const EDITABLE_QUIZ = { status: "DRAFT", attempts: { none: {} } } as const;
