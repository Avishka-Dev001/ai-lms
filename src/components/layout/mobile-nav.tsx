"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { buttonVariants } from "@/components/ui/button";
import { NAV_LINKS } from "@/lib/site";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "md:hidden" })}
        aria-label="Open menu"
      >
        <Menu />
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(20rem,90vw)] bg-paper">
        <SheetTitle className="px-5 pt-5 font-display text-2xl">Menu</SheetTitle>
        <nav aria-label="Mobile" className="flex flex-col px-5 pb-5">
          {NAV_LINKS.map((l) => (
            <SheetClose
              key={l.href}
              render={<Link href={l.href} />}
              className="border-b border-rule py-4 text-base text-ink"
            >
              {l.label}
            </SheetClose>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
