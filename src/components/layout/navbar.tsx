import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { NAV_LINKS } from "@/lib/site";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-paper/95 backdrop-blur-sm supports-[backdrop-filter]:bg-paper/85">
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm text-ink-soft transition-colors hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Show when="signed-out">
            <Link href="/sign-in" className={buttonVariants({ variant: "ghost", size: "lg", className: "hidden sm:inline-flex" })}>
              Sign in
            </Link>
            <Link href="/sign-up" className={buttonVariants({ size: "lg" })}>
              Get started
            </Link>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Dashboard
            </Link>
            <UserButton />
          </Show>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
