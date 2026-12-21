import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function CourseNotFound() {
  return (
    <div className="max-w-xl">
      <p className="eyebrow text-vermilion">404</p>
      <h1 className="mt-3 text-h1">That course isn’t in your list.</h1>
      <p className="mt-3 leading-relaxed text-ink-soft">It may have been deleted, or the link is wrong. You can only open courses you own.</p>
      <Link href="/instructor/courses" className={buttonVariants({ size: "lg", className: "mt-6 h-10 px-5 text-sm" })}>
        Back to your courses
      </Link>
    </div>
  );
}
