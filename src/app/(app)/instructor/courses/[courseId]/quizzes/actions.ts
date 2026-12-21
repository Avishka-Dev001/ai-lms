"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { findOwnedCourse, findOwnedQuestion, findOwnedQuiz } from "@/lib/access";
import { questionFieldsSchema } from "@/lib/ai/schema";
import { normalizeForMatch, quoteInHaystack } from "@/lib/ai/text";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { createQuizSchema } from "@/lib/quizzes/inputs";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "That input was not valid.";
const idSchema = z.string().min(1).max(60);

export async function createQuiz(input: unknown): Promise<Result<{ quizId: string }>> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const parsed = createQuizSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { courseId, title, materialIds } = parsed.data;
  const ids = [...new Set(materialIds)];

  const course = await findOwnedCourse(who.user, courseId);
  if (!course) return { ok: false, error: "That course no longer exists." };
  const ready = await db.material.count({ where: { id: { in: ids }, courseId, status: "READY", extractedText: { not: null } } });
  if (ready !== ids.length) return { ok: false, error: "One of the selected files is not ready or no longer exists." };

  const quiz = await db.quiz.create({ data: { courseId, title, materials: { create: ids.map((materialId) => ({ materialId })) } }, select: { id: true } });
  revalidatePath(`/instructor/courses/${courseId}`);
  return { ok: true, quizId: quiz.id };
}

export async function deleteQuiz(quizId: string): Promise<Result<{ courseId: string }>> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const quiz = await findOwnedQuiz(who.user, String(quizId).slice(0, 60));
  if (!quiz) return { ok: false, error: "That quiz no longer exists." };
  await db.quiz.deleteMany({ where: { id: quiz.id, course: { instructorId: who.user.id } } });
  revalidatePath(`/instructor/courses/${quiz.courseId}`);
  return { ok: true, courseId: quiz.courseId };
}

const statusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

export async function setQuestionStatus(questionId: string, status: string): Promise<Result> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success || !idSchema.safeParse(questionId).success) return { ok: false, error: "That input was not valid." };
  const { count } = await db.question.updateMany({ where: { id: questionId, quiz: { course: { instructorId: who.user.id } } }, data: { status: parsed.data } });
  return count === 1 ? { ok: true } : { ok: false, error: "That question no longer exists." };
}

const editSchema = z.object({ prompt: z.string(), options: z.array(z.string()), correctIndex: z.number(), explanation: z.string() });

/** Edits are validated exactly like generated questions. An edited question can never be overwritten by the AI, and an approved one goes back to Pending. */
export async function updateQuestion(questionId: string, input: unknown): Promise<Result> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const shape = editSchema.safeParse(input);
  const fields = shape.success ? questionFieldsSchema.safeParse(shape.data) : null;
  if (!fields?.success) return { ok: false, error: fields ? firstIssue(fields.error) : "That input was not valid." };
  if (!idSchema.safeParse(questionId).success) return { ok: false, error: "That input was not valid." };
  const q = await findOwnedQuestion(who.user, questionId);
  if (!q) return { ok: false, error: "That question no longer exists." };

  const f = fields.data;
  await db.$transaction(async (tx) => {
    await tx.question.updateMany({
      where: { id: q.id, quiz: { course: { instructorId: who.user.id } } },
      data: { prompt: f.prompt, explanation: f.explanation, editedAt: new Date(), status: q.status === "APPROVED" ? "PENDING" : q.status },
    });
    await tx.option.deleteMany({ where: { questionId: q.id } });
    await tx.option.createMany({ data: f.options.map((text, position) => ({ questionId: q.id, text, isCorrect: position === f.correctIndex, position })) });
  }, { timeout: 20_000 });
  return { ok: true };
}

/** Instructor-written question. Created Approved (the author is the reviewer). An optional source quote must really exist in the quiz's material. */
export async function addQuestion(quizId: string, input: unknown): Promise<Result> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const shape = editSchema.extend({ sourceExcerpt: z.string().max(600).optional() }).safeParse(input);
  const fields = shape.success ? questionFieldsSchema.safeParse(shape.data) : null;
  if (!shape.success || !fields?.success) return { ok: false, error: fields && !fields.success ? firstIssue(fields.error) : "That input was not valid." };
  if (!idSchema.safeParse(quizId).success) return { ok: false, error: "That input was not valid." };
  const quiz = await findOwnedQuiz(who.user, quizId);
  if (!quiz) return { ok: false, error: "That quiz no longer exists." };

  const quote = shape.data.sourceExcerpt?.trim() ?? "";
  if (quote) {
    const texts = await db.material.findMany({ where: { quizzes: { some: { quizId: quiz.id } }, extractedText: { not: null } }, select: { extractedText: true } });
    const check = quoteInHaystack(quote, normalizeForMatch(texts.map((t) => t.extractedText).join("\n")));
    if (check !== "ok") return { ok: false, error: check === "short" ? "A source quote needs at least 5 words, or leave it empty." : "That quote was not found word for word in this quiz’s material. Fix it or leave it empty." };
  }
  const f = fields.data;
  const last = await db.question.aggregate({ where: { quizId: quiz.id }, _max: { position: true } });
  await db.question.create({
    data: {
      quizId: quiz.id,
      prompt: f.prompt,
      explanation: f.explanation,
      sourceExcerpt: quote,
      status: "APPROVED",
      origin: "MANUAL",
      position: (last._max.position ?? -1) + 1,
      options: { create: f.options.map((text, position) => ({ text, isCorrect: position === f.correctIndex, position })) },
    },
  });
  return { ok: true };
}
