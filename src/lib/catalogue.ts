import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import type { CourseLevel } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

/**
 * Student-facing reads. Every query here selects explicit public fields: never `include`, never `options`,
 * `isCorrect`, `explanation` or `sourceExcerpt`. Question data is reduced to an approved-question COUNT.
 */
export const PAGE_SIZE = 9;

const COUNTS = {
  materials: { where: { status: "READY" as const } },
  quizzes: { where: { status: "PUBLISHED" as const } },
  enrollments: true,
} satisfies Prisma.CourseCountOutputTypeSelect;

const CARD = {
  id: true, title: true, summary: true, category: true, level: true, publishedAt: true,
  instructor: { select: { name: true } },
  _count: { select: COUNTS },
} satisfies Prisma.CourseSelect;

export type CourseCard = Prisma.CourseGetPayload<{ select: typeof CARD }> & { enrolled: boolean };

export const instructorName = (name: string | null) => name?.trim() || "Instructor";

export type CatalogueQuery = { q: string; category: string; level: CourseLevel | ""; page: number };

export async function listCatalogue(userId: string, query: CatalogueQuery) {
  const where: Prisma.CourseWhereInput = {
    status: "PUBLISHED",
    ...(query.category && { category: query.category }),
    ...(query.level && { level: query.level }),
    ...(query.q && {
      OR: [
        { title: { contains: query.q, mode: "insensitive" } },
        { summary: { contains: query.q, mode: "insensitive" } },
        { category: { contains: query.q, mode: "insensitive" } },
        { instructor: { name: { contains: query.q, mode: "insensitive" } } },
      ],
    }),
  };
  const total = await db.course.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, query.page), pages);
  const rows = await db.course.findMany({
    where, select: CARD, orderBy: [{ publishedAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
  });
  const mine = new Set((await db.enrollment.findMany({ where: { userId, courseId: { in: rows.map((r) => r.id) } }, select: { courseId: true } })).map((e) => e.courseId));
  return { courses: rows.map((r): CourseCard => ({ ...r, enrolled: mine.has(r.id) })), total, page, pages };
}

export async function publishedCategories() {
  const rows = await db.course.groupBy({ by: ["category"], where: { status: "PUBLISHED" }, orderBy: { category: "asc" } });
  return rows.map((r) => r.category);
}

export async function listMyCourses(userId: string) {
  const rows = await db.enrollment.findMany({
    where: { userId, course: { status: "PUBLISHED" } },
    orderBy: { enrolledAt: "desc" },
    select: { enrolledAt: true, course: { select: CARD } },
  });
  return rows.map((r) => ({ enrolledAt: r.enrolledAt, course: { ...r.course, enrolled: true } }));
}

/** The course exactly as a student may see it: PUBLISHED only. Drafts return null (404). Cached per request (layout + page). */
export const getStudentCourse = cache(async (courseId: string, userId: string) => {
  const course = await db.course.findFirst({
    where: { id: courseId, status: "PUBLISHED" },
    select: { ...CARD, description: true, createdAt: true, enrollments: { where: { userId }, select: { id: true } } },
  });
  if (!course) return null;
  const { enrollments, ...rest } = course;
  return { ...rest, enrolled: enrollments.length > 0 };
});

/** Titles and file metadata only. No extracted text, no failure/injection data. */
export function listStudentMaterials(courseId: string) {
  return db.material.findMany({
    where: { courseId, status: "READY" },
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, mimeType: true, sizeBytes: true, pageCount: true, wordCount: true },
  });
}

export type StudentQuiz = { id: string; title: string; questionCount: number; durationMinutes: number };

/** Published quizzes with their APPROVED question count. Nothing else about the questions is read. */
export async function listStudentQuizzes(courseId: string): Promise<StudentQuiz[]> {
  const quizzes = await db.quiz.findMany({
    where: { courseId, status: "PUBLISHED" },
    orderBy: { publishedAt: "asc" },
    select: { id: true, title: true, durationMinutes: true, questionsPerAttempt: true, _count: { select: { questions: { where: { status: "APPROVED" } } } } },
  });
  return quizzes
    .filter((q) => q._count.questions > 0)
    .map((q) => ({ id: q.id, title: q.title, durationMinutes: q.durationMinutes, questionCount: q.questionsPerAttempt ? Math.min(q.questionsPerAttempt, q._count.questions) : q._count.questions }));
}
