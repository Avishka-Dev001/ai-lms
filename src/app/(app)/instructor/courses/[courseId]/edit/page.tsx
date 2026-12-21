import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { CourseForm } from "@/components/courses/course-form";
import { requireOwnedCourse } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { updateCourse } from "../../actions";

export const metadata: Metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const user = await requireRole("INSTRUCTOR");
  const course = await requireOwnedCourse(user, (await params).courseId);
  return (
    <>
      <PageHeader eyebrow="Edit course" title={course.title} lead="Update the details students and you will see." />
      <CourseForm action={updateCourse.bind(null, course.id)} defaults={course} cancelHref={`/instructor/courses/${course.id}`} submitLabel="Save changes" />
    </>
  );
}
