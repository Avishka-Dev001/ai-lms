"use server";

import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";

/** Students only (instructors get 403). Idempotent: the unique (userId, courseId) row plus skipDuplicates means a double click or replay creates one row. */
export async function enrollInCourse(courseId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const who = await authorize("STUDENT");
  if (!who.ok) return { ok: false, error: who.message };
  if (typeof courseId !== "string" || courseId.length < 1 || courseId.length > 60) return { ok: false, error: "That input was not valid." };
  const course = await db.course.findFirst({ where: { id: courseId, status: "PUBLISHED" }, select: { id: true } });
  if (!course) return { ok: false, error: "This course is not available." };
  await db.enrollment.createMany({ data: [{ userId: who.user.id, courseId: course.id }], skipDuplicates: true });
  revalidatePath("/student", "layout");
  return { ok: true };
}
