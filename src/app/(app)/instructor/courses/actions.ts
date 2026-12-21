"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { findOwnedCourse, findOwnedMaterial } from "@/lib/access";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { extractFromBuffer, sniffFileType } from "@/lib/materials/extract";
import { MAX_FILE_BYTES, MAX_FILES_PER_COURSE, blobPrefix, extOf } from "@/lib/materials/limits";
import { deleteBlobs, deleteCourseBlobs, readBlob } from "@/lib/materials/storage";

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
  if (!(await findOwnedCourse(who.user, courseId))) return { error: "That course no longer exists." };
  const { values, parsed } = readForm(formData);
  if (!parsed.success) return failure(values, parsed.error.issues);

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
  fileName: z.string().trim().min(1).max(200),
});

export type ProcessResult = { ok: true; status: "READY" | "FAILED" } | { ok: false; error: string };

/**
 * Runs after the browser has uploaded straight to private Blob: re-checks auth + ownership, verifies the
 * real file type from its bytes, extracts + normalises text, scans for injection patterns, stores the result.
 */
export async function processMaterial(input: unknown): Promise<ProcessResult> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const parsed = processSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That upload request was not valid." };
  const { courseId, pathname, fileName } = parsed.data;

  const course = await findOwnedCourse(who.user, courseId);
  const prefix = blobPrefix(courseId);
  // The pathname must be one this server's token route could have issued for this course.
  if (!course || !pathname.startsWith(prefix) || pathname.includes("..") || pathname.slice(prefix.length).includes("/")) {
    return { ok: false, error: "That upload could not be matched to your course." };
  }
  const claimedExt = extOf(fileName);
  if (!claimedExt) {
    await deleteBlobs([pathname]);
    return { ok: false, error: "Only PDF, DOCX and DOC files are accepted." };
  }

  const existing = await db.material.findUnique({ where: { blobPathname: pathname }, select: { id: true } });
  if (existing) return { ok: false, error: "This upload was already processed." };
  if ((await db.material.count({ where: { courseId } })) >= MAX_FILES_PER_COURSE) {
    await deleteBlobs([pathname]);
    return { ok: false, error: "This course has reached its file limit." };
  }

  const buf = await readBlob(pathname, MAX_FILE_BYTES).catch(() => null);
  if (!buf) {
    await deleteBlobs([pathname]);
    return { ok: false, error: "The file is missing or larger than the 20 MB limit." };
  }
  const sniffed = sniffFileType(buf);
  if (!sniffed) {
    await deleteBlobs([pathname]);
    return { ok: false, error: `“${fileName}” is not a real PDF or Word document, even though its name says so. It was rejected and removed.` };
  }

  const material = await db.material.create({
    data: {
      courseId,
      title: fileName.replace(/\.[^.]+$/, "").slice(0, 120) || "Untitled material",
      fileName,
      mimeType: sniffed.mime,
      sizeBytes: buf.length,
      blobPathname: pathname,
      status: "PROCESSING",
    },
    select: { id: true },
  });

  let status: "READY" | "FAILED";
  try {
    const result = await extractFromBuffer(buf, sniffed.ext);
    if (result.ok) {
      await db.material.update({
        where: { id: material.id },
        data: { status: "READY", extractedText: result.text, wordCount: result.wordCount, pageCount: result.pageCount, injectionFlags: result.flags },
      });
    } else {
      await db.material.update({ where: { id: material.id }, data: { status: "FAILED", failureReason: result.reason } });
    }
    status = result.ok ? "READY" : "FAILED";
  } catch (error) {
    // Never leave a row spinning on an unexpected error; log the type only and show a generic reason.
    console.error("Material processing failed:", error instanceof Error ? error.name : "unknown error");
    await db.material
      .update({ where: { id: material.id }, data: { status: "FAILED", failureReason: "Something went wrong while reading this file. Delete it and upload it again." } })
      .catch(() => null);
    status = "FAILED";
  }
  revalidatePath(`/instructor/courses/${courseId}`);
  return { ok: true, status };
}

export async function deleteMaterial(materialId: string): Promise<{ ok: boolean; error?: string }> {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return { ok: false, error: who.message };
  const material = await findOwnedMaterial(who.user, materialId);
  if (!material) return { ok: false, error: "That file no longer exists." };

  await db.material.deleteMany({ where: { id: material.id, course: { instructorId: who.user.id } } });
  await deleteBlobs([material.blobPathname]);
  revalidatePath(`/instructor/courses/${material.courseId}`);
  return { ok: true };
}
