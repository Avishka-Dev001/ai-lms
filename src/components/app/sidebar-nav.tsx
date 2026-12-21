"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** `include`/`exclude` are regex sources (functions cannot cross the server/client boundary): `include` also activates the item, `exclude` deactivates it. */
export type NavItem = { href: string; label: string; exact?: boolean; include?: string; exclude?: string };

export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {items.map((item) => {
        const base = pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
        const active = item.exclude && new RegExp(item.exclude).test(pathname) ? false : base || (!!item.include && new RegExp(item.include).test(pathname));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors",
              active ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-deep hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
