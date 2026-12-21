"use server";

import { z } from "zod";
import { finalizeAttempt, saveAnswer, startAttempt } from "@/lib/attempts";
import { authorize } from "@/lib/auth";

const id = z.string().min(1).max(60);
type Denied = { ok: false; error: string; closed?: boolean };

/** Every attempt action: STUDENT role, then enrolment/publish/ownership/timing are enforced inside src/lib/attempts.ts (all scoped by the student's id). */
export async function startQuizAttempt(quizId: string): Promise<{ ok: true; attemptId: string } | Denied> {
  const who = await authorize("STUDENT");
  if (!who.ok) return { ok: false, error: who.message };
  if (!id.safeParse(quizId).success) return { ok: false, error: "That input was not valid." };
  return startAttempt(who.user.id, quizId);
}

export async function saveAttemptAnswer(attemptId: string, questionId: string, optionId: string): Promise<{ ok: true } | Denied> {
  const who = await authorize("STUDENT");
  if (!who.ok) return { ok: false, error: who.message };
  if (![attemptId, questionId, optionId].every((v) => id.safeParse(v).success)) return { ok: false, error: "That input was not valid." };
  return saveAnswer(who.user.id, attemptId, questionId, optionId);
}

const answersSchema = z.record(id, id.nullable());

export async function submitQuizAttempt(attemptId: string, answers: unknown): Promise<{ ok: true; status: "SUBMITTED" | "EXPIRED" } | Denied> {
  const who = await authorize("STUDENT");
  if (!who.ok) return { ok: false, error: who.message };
  const parsed = answersSchema.safeParse(answers ?? {});
  if (!id.safeParse(attemptId).success || !parsed.success) return { ok: false, error: "That input was not valid." };
  const res = await finalizeAttempt(who.user.id, attemptId, parsed.data);
  return res.ok ? { ok: true, status: res.status } : res;
}
