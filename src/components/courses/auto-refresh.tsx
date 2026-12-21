"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** While files are still processing, re-fetch the page data every few seconds so status (and server-side recovery) shows up without a manual reload. */
export function AutoRefresh({ active, everyMs = 5000 }: { active: boolean; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs, router]);
  return null;
}
