"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteMaterial } from "@/app/(app)/instructor/courses/actions";

export function DeleteMaterial({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!confirming) {
    return (
      <button type="button" aria-label={`Delete ${name}`} onClick={() => setConfirming(true)} className="rounded-md px-2 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10">
        Delete
      </button>
    );
  }
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await deleteMaterial(id);
            if (!res.ok) {
              setError(res.error ?? "Could not delete.");
              return;
            }
            router.refresh();
          })
        }
        className="rounded-md bg-destructive/10 px-2 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50"
      >
        {pending ? "Deleting…" : "Confirm"}
      </button>
      <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="rounded-md px-2 py-1.5 text-xs font-medium hover:bg-paper-deep">
        Cancel
      </button>
      {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
