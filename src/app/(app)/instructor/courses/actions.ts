"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { findOwnedCourse, findOwnedMaterial } from "@/lib/access";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { allOk, courseChecklist } from "@/lib/publishing";
import { extractMaterial } from "@/lib/materials/process";
import { deleteBlobs, deleteCourseBlobs } from "@/lib/materials/storage";

const text = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} needs at least ${min} characters.`).max(max, `${label} can be at most ${max} characters.`);

const courseSchema = z.object({
  title: text(3, 100, "The title"),
  summary: text(10, 200, "The summary"),
  description: text(20, 4000, "The description"),
  category: text(2, 40, "The category"),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"], "Choose a level."),
});

export type CourseFormState = {
  error?: string;
  fieldErrors?: Partial<Record<keyof z.infer<typeof courseSchema>, string>>;
  values?: Record<string, string>;
};

function readForm(formData: FormData) {
  const values = Object.fromEntries(["title", "summary", "description", "category", "level"].map((k) => [k, String(formData.get(k) ?? "")]));
  return { values, parsed: courseSchema.safeParse(values) };
}

function failure(values: Record<string, string>, issues: z.core.$ZodIssue[]): CourseFormState {
  const fieldErrors: CourseFormState["fieldErrors"] = {};
  for (const i of issues) fieldErrors[i.path[0] as keyof typeof fieldErrors] ??= i.message;
  return { fieldErrors, values };
}

const slugify = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "course";

export async function createCourse(_prev: CourseFormState, formData: FormData): Promise<CourseFormState> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { error: who.message };
  const { values, parsed } = readForm(formData);
  if (!parsed.success) return failure(values, parsed.error.issues);

  const course = await db.course.create({
    data: { ...parsed.data, slug: `${slugify(parsed.data.title)}-${randomBytes(3).toString("hex")}`, instructorId: who.user.id },
    select: { id: true },
  });
  revalidatePath("/instructor", "layout");
  redirect(`/instructor/courses/${course.id}`);
}

export async function updateCourse(courseId: string, _prev: CourseFormState, formData: FormData): Promise<CourseFormState> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { error: who.message };
  const existing = await findOwnedCourse(who.user, courseId);
  if (!existing) return { error: "That course no longer exists." };
  const { values, parsed } = readForm(formData);
  if (!parsed.success) return failure(values, parsed.error.issues);
  if (existing.status === "PUBLISHED") {
    const readyMaterials = await db.material.count({ where: { courseId, status: "READY" } });
    const failed = courseChecklist({ description: parsed.data.description, readyMaterials }).find((i) => !i.ok);
    if (failed) {
      const message = `This course is published, so it must keep meeting the publish requirements: ${failed.label.toLowerCase()}. Unpublish it first to shorten the description.`;
      return { error: message, fieldErrors: failed.id === "description" ? { description: message } : undefined, values };
    }
  }

  // Ownership is part of the write itself, not only of the check above.
  const { count } = await db.course.updateMany({ where: { id: courseId, instructorId: who.user.id }, data: parsed.data });
  if (count === 0) return { error: "That course no longer exists." };
  revalidatePath("/instructor", "layout");
  redirect(`/instructor/courses/${courseId}`);
}

export async function deleteCourse(courseId: string): Promise<{ error: string } | never> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { error: who.message };
  const course = await findOwnedCourse(who.user, courseId);
  if (!course) return { error: "That course no longer exists." };

  // Rows first (the source of truth), then every blob under the course prefix; a blob that fails to delete is merely orphaned storage.
  await db.course.deleteMany({ where: { id: courseId, instructorId: who.user.id } });
  await deleteCourseBlobs(courseId);
  revalidatePath("/instructor", "layout");
  redirect("/instructor/courses");
}

const processSchema = z.object({
  courseId: z.string().min(1).max(60),
  pathname: z.string().min(1).max(300),
});

export type ProcessResult = { ok: true; status: "READY" | "FAILED" } | { ok: false; error: string };

/**
 * Runs after the browser has uploaded straight to private Blob. The row already exists (created with the upload token);
 * this re-checks ownership and extracts. If this request never arrives or dies, recovery picks the row up later.
 */
export async function processMaterial(input: unknown): Promise<ProcessResult> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const parsed = processSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That upload request was not valid." };
  const { courseId, pathname } = parsed.data;

  const material = (await findOwnedCourse(who.user, courseId)) && (await db.material.findFirst({ where: { blobPathname: pathname, courseId }, select: { id: true } }));
  if (!material) return { ok: false, error: "That upload could not be matched to your course." };

  const outcome = await extractMaterial(material.id, "fresh");
  revalidatePath(`/instructor/courses/${courseId}`);
  return outcome === "SKIPPED" ? { ok: false, error: "This upload is already being processed." } : { ok: true, status: outcome };
}

/** Retry button for a failed or stuck file: re-reads the stored blob. Ownership-checked. */
export async function retryMaterial(materialId: string): Promise<{ ok: boolean; error?: string }> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const material = await findOwnedMaterial(who.user, String(materialId).slice(0, 60));
  if (!material) return { ok: false, error: "That file no longer exists." };
  const outcome = await extractMaterial(material.id, "retry");
  revalidatePath(`/instructor/courses/${material.courseId}`);
  return outcome === "SKIPPED" ? { ok: false, error: "This file is still being processed. Give it a moment." } : { ok: true };
}

export async function deleteMaterial(materialId: string): Promise<{ ok: boolean; error?: string }> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const material = await findOwnedMaterial(who.user, materialId);
  if (!material) return { ok: false, error: "That file no longer exists." };
  if (material.status === "READY") {
    const course = await db.course.findUnique({ where: { id: material.courseId }, select: { status: true, _count: { select: { materials: { where: { status: "READY" } } } } } });
    if (course?.status === "PUBLISHED" && course._count.materials <= 1) return { ok: false, error: "This is the last ready file of a published course. Unpublish the course first, or upload another file." };
  }

  await db.material.deleteMany({ where: { id: material.id, course: { instructorId: who.user.id } } });
  await deleteBlobs([material.blobPathname]);
  revalidatePath(`/instructor/courses/${material.courseId}`);
  return { ok: true };
}

/** Publish needs the checklist to pass (re-checked on the server). Unpublish hides the course from students; enrolments are kept. */
export async function setCoursePublished(courseId: string, publish: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  if (typeof courseId !== "string" || courseId.length > 60 || typeof publish !== "boolean") return { ok: false, error: "That input was not valid." };
  const course = await findOwnedCourse(who.user, courseId);
  if (!course) return { ok: false, error: "That course no longer exists." };
  const owned = { id: course.id, instructorId: who.user.id };
  if (!publish) {
    await db.course.updateMany({ where: { ...owned, status: "PUBLISHED" }, data: { status: "DRAFT" } });
  } else {
    const readyMaterials = await db.material.count({ where: { courseId: course.id, status: "READY" } });
    if (!allOk(courseChecklist({ description: course.description, readyMaterials }))) return { ok: false, error: "The publish checklist is not complete yet." };
    await db.course.updateMany({ where: { ...owned, status: "DRAFT" }, data: { status: "PUBLISHED", publishedAt: new Date() } });
  }
  revalidatePath("/instructor", "layout");
  revalidatePath("/student", "layout");
  return { ok: true };
}
