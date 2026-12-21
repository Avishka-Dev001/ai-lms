import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-start gap-5 py-24">
      <p className="eyebrow text-vermilion">404</p>
      <h1 className="text-h1">This page isn’t in the course.</h1>
      <p className="max-w-md text-ink-soft">The link may be old, or the course may no longer be published.</p>
      <Link href="/" className={buttonVariants({ size: "lg", className: "h-10 px-4" })}>
        Back to the home page
      </Link>
    </div>
  );
}
