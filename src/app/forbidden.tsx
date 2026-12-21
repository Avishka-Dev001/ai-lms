import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/roles";

export default async function Forbidden() {
  const user = await getCurrentUser();
  const mine = user?.role ? ROLE_LABEL[user.role].toLowerCase() : null;
  const other = user?.role === "INSTRUCTOR" ? "student" : "instructor";

  return (
    <div className="container-page py-20 sm:py-28">
      <p className="eyebrow text-vermilion">403 · Access denied</p>
      <h1 className="mt-4 max-w-2xl text-h1">That area belongs to another role.</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
        {mine
          ? `You’re signed in as ${mine === "instructor" ? "an" : "a"} ${mine}, and this page is only for ${other}s. Roles are fixed after sign-up, so each one sees its own workspace.`
          : "You don’t have access to this page."}
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "h-11 px-5 text-base" })}>
          Go to my dashboard
        </Link>
        <Link href="/" className={buttonVariants({ variant: "outline", size: "lg", className: "h-11 px-5 text-base" })}>
          Home page
        </Link>
      </div>
    </div>
  );
}
