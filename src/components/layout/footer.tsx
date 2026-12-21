import Link from "next/link";
import { Logo } from "./logo";
import { SITE } from "@/lib/site";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#guardrails", label: "AI guardrails" },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    title: "Roles",
    links: [
      { href: "/#roles", label: "For instructors" },
      { href: "/#roles", label: "For students" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/sign-in", label: "Sign in" },
      { href: "/sign-up", label: "Create an account" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-rule bg-paper-deep">
      <div className="container-page grid gap-12 py-14 md:grid-cols-[1.4fr_2fr]">
        <div className="max-w-xs space-y-4">
          <Logo />
          <p className="text-sm leading-relaxed text-ink-soft">
            Quizzes that cite their sources. Built for instructors who write their own material and students who want to
            know why an answer is right.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="eyebrow !font-sans">{col.title}</h2>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-sm text-ink transition-colors hover:text-vermilion">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-rule">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p>{SITE.credit}</p>
          <p>
            {SITE.name} · {new Date().getFullYear()} · Next.js, Prisma, Clerk, Gemini
          </p>
        </div>
      </div>
    </footer>
  );
}
