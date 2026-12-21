import type { ReactNode } from "react";
import type { User } from "@/generated/prisma/client";
import { ROLE_LABEL } from "@/lib/roles";
import { SidebarNav, type NavItem } from "./sidebar-nav";

export function AppShell({ user, items, children }: { user: User & { role: NonNullable<User["role"]> }; items: NavItem[]; children: ReactNode }) {
  return (
    <div className="container-page grid gap-8 py-8 lg:grid-cols-[14rem_1fr] lg:gap-12 lg:py-12">
      <aside className="min-w-0 space-y-5 border-b border-rule pb-5 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-8">
        <div className="min-w-0">
          <p className="eyebrow text-vermilion">{ROLE_LABEL[user.role]} workspace</p>
          <p className="mt-2 truncate font-medium">{user.name ?? user.email}</p>
          {user.name && <p className="truncate text-xs text-ink-soft">{user.email}</p>}
        </div>
        <SidebarNav items={items} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
