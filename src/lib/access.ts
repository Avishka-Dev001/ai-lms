import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Course, Material, Quiz } from "@/generated/prisma/client";
import { getCurrentUser, type UserWithRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { EDITABLE_QUIZ } from "@/lib/publishing";

/**
 * Ownership layer (on top of role checks). Every query that touches a course or material
 * scopes by the instructor, so another instructor's id simply matches nothing.
 */

/** Pages: the instructor's own course, or a real 404 (never reveals that someone else's exists). */
// Cached per request: the course layout and the page both call it and cost one query.
const ownedCourse = cache((instructorId: string, courseId: string) => db.course.findFirst({ where: { id: courseId, instructorId } }));
export async function requireOwnedCourse(user: UserWithRole, courseId: string): Promise<Course> {
  const course = await ownedCourse(user.id, courseId);
  if (!course) notFound();
  return course;
}

const ownedQuiz = cache((instructorId: string, quizId: string, courseId: string) =>
  db.quiz.findFirst({ where: { id: quizId, courseId, course: { instructorId } } }),
);
/** Pages: the instructor's own quiz inside that course, or 404. */
export async function requireOwnedQuiz(user: UserWithRole, courseId: string, quizId: string): Promise<Quiz> {
  const quiz = await ownedQuiz(user.id, quizId, courseId);
  if (!quiz) notFound();
  return quiz;
}

/** Actions/routes. Quiz, question and run lookups all join up to the course's instructor. */
export function findOwnedQuiz(user: UserWithRole, quizId: string) {
  return db.quiz.findFirst({ where: { id: quizId, course: { instructorId: user.id } } });
}
export function findOwnedQuestion(user: UserWithRole, questionId: string) {
  return db.question.findFirst({ where: { id: questionId, quiz: { course: { instructorId: user.id } } }, include: { options: { orderBy: { position: "asc" } } } });
}
export function findOwnedRun(user: UserWithRole, runId: string) {
  return db.generationRun.findFirst({ where: { id: runId, quiz: { course: { instructorId: user.id } } } });
}

/** Actions/route handlers: same check, returning null instead of throwing. */
export function findOwnedCourse(user: UserWithRole, courseId: string) {
  return db.course.findFirst({ where: { id: courseId, instructorId: user.id } });
}

export function findOwnedMaterial(user: UserWithRole, materialId: string) {
  return db.material.findFirst({ where: { id: materialId, course: { instructorId: user.id } } });
}

export const isQuizEditable = async (quizId: string) => (await db.quiz.count({ where: { id: quizId, ...EDITABLE_QUIZ } })) === 1;

export type MaterialAccess =
  | { ok: true; material: Material; via: "owner" | "student" }
  | { ok: false; status: 401 | 403 | 404 };

/**
 * The single permission check for reading a material file (owner instructor, or student enrolled in the published course).
 */
export async function authorizeMaterialAccess(materialId: string): Promise<MaterialAccess> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, status: 401 };
  if (user.role === "INSTRUCTOR") {
    const material = await findOwnedMaterial(user as UserWithRole, materialId);
    return material ? { ok: true, material, via: "owner" } : { ok: false, status: 404 };
  }
  if (user.role === "STUDENT") {
    // Enrolled in a PUBLISHED course, and the file is READY. Anything else looks like "does not exist".
    const material = await db.material.findFirst({ where: { id: materialId, status: "READY", course: { status: "PUBLISHED", enrollments: { some: { userId: user.id } } } } });
    return material ? { ok: true, material, via: "student" } : { ok: false, status: 404 };
  }
  return { ok: false, status: 403 };
}
