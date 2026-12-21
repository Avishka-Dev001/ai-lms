import "server-only";
import { notFound } from "next/navigation";
import type { Course, Material } from "@/generated/prisma/client";
import { getCurrentUser, type UserWithRole } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Ownership layer (on top of role checks). Every query that touches a course or material
 * scopes by the instructor, so another instructor's id simply matches nothing.
 */

/** Pages: the instructor's own course, or a real 404 (never reveals that someone else's exists). */
export async function requireOwnedCourse(user: UserWithRole, courseId: string): Promise<Course> {
  const course = await db.course.findFirst({ where: { id: courseId, instructorId: user.id } });
  if (!course) notFound();
  return course;
}

/** Actions/route handlers: same check, returning null instead of throwing. */
export function findOwnedCourse(user: UserWithRole, courseId: string) {
  return db.course.findFirst({ where: { id: courseId, instructorId: user.id } });
}

export function findOwnedMaterial(user: UserWithRole, materialId: string) {
  return db.material.findFirst({ where: { id: materialId, course: { instructorId: user.id } } });
}

export type MaterialAccess =
  | { ok: true; material: Material; via: "owner" }
  | { ok: false; status: 401 | 403 | 404 };

/**
 * The single permission check for reading a material file. Used by the file route today.
 * Phase 4: add the STUDENT branch here (enrolment in the course + course PUBLISHED) and every
 * caller picks it up; nothing else needs to change.
 */
export async function authorizeMaterialAccess(materialId: string): Promise<MaterialAccess> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, status: 401 };
  if (user.role === "INSTRUCTOR") {
    const material = await findOwnedMaterial(user as UserWithRole, materialId);
    return material ? { ok: true, material, via: "owner" } : { ok: false, status: 404 };
  }
  return { ok: false, status: 403 };
}
