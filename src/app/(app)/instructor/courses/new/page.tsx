import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { CourseForm } from "@/components/courses/course-form";
import { requireRole } from "@/lib/auth";
import { createCourse } from "../actions";

export const metadata: Metadata = { title: "New course" };

export default async function NewCoursePage() {
  await requireRole("INSTRUCTOR");
  return (
    <>
      <PageHeader eyebrow="New course" title="Create a course" lead="Start with the basics. New courses are drafts, and you can change everything later." />
      <CourseForm action={createCourse} cancelHref="/instructor/courses" submitLabel="Create course" />
    </>
  );
}
