"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { retryMaterial } from "@/app/(app)/instructor/courses/actions";

export function RetryMaterial({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        aria-label={`Try reading ${name} again`}
        onClick={() =>
          start(async () => {
            const res = await retryMaterial(id);
            setError(res.ok ? null : (res.error ?? "Could not retry."));
            router.refresh();
          })
        }
        className="rounded-md border border-rule bg-paper px-2.5 py-1 text-xs font-medium hover:bg-paper-deep disabled:opacity-50"
      >
        {pending ? "Reading…" : "Try again"}
      </button>
      {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
