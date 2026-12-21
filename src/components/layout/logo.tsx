import Link from "next/link";
import { SITE } from "@/lib/site";

export function Logo() {
  return (
    <Link href="/" className="group inline-flex items-baseline gap-1.5 rounded-sm" aria-label={`${SITE.name} home`}>
      <span className="font-display text-2xl leading-none tracking-tight">{SITE.name}</span>
      <span aria-hidden className="size-1.5 rounded-full bg-vermilion transition-transform group-hover:scale-150" />
    </Link>
  );
}
