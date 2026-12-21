import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="max-w-xl">
      <p className="eyebrow text-vermilion">404</p>
      <h1 className="mt-3 text-h1">That course isn’t available.</h1>
      <p className="mt-3 leading-relaxed text-ink-soft">It may be unpublished, removed, or the link is wrong. Published courses are listed in the catalogue.</p>
      <Link href="/student/courses" className={buttonVariants({ size: "lg", className: "mt-6 h-10 px-5 text-sm" })}>Browse the catalogue</Link>
    </section>
  );
}
