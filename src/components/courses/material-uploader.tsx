"use client";

import { upload } from "@vercel/blob/client";
import { UploadCloud, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

const CONCURRENCY = 3;
import { processMaterial } from "@/app/(app)/instructor/courses/actions";
import { FILE_TYPES, MAX_FILE_BYTES, blobPrefix, extOf, formatBytes } from "@/lib/materials/limits";
import { cn } from "@/lib/utils";

type Item = { key: string; name: string; size: number; phase: "uploading" | "processing" | "error"; progress: number; error?: string };

/**
 * Browser → private Blob directly (token from /api/materials/upload), then processMaterial on the server.
 * Nothing large ever goes through a Vercel function, so the 4.5 MB request-body limit does not apply.
 */
export function MaterialUploader({ courseId, remaining }: { courseId: string; remaining: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const queue = useRef<(() => Promise<void>)[]>([]);
  const active = useRef(0);
  const patch = useCallback((key: string, p: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...p } : i))), []);

  const run = useCallback(
    async (file: File, key: string) => {
      const ext = extOf(file.name)!;
      try {
        const blob = await upload(`${blobPrefix(courseId)}${crypto.randomUUID()}.${ext}`, file, {
          access: "private",
          contentType: FILE_TYPES[ext].mime,
          handleUploadUrl: "/api/materials/upload",
          clientPayload: JSON.stringify({ courseId, fileName: file.name, size: file.size }),
          multipart: file.size > 8 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => patch(key, { progress: Math.round(percentage) }),
        });
        patch(key, { phase: "processing", progress: 100 });
        const res = await processMaterial({ courseId, pathname: blob.pathname });
        if (!res.ok) return patch(key, { phase: "error", error: res.error });
        // The saved row (ready or failed, with its reason) now appears in the list below.
        router.refresh();
        setItems((all) => all.filter((i) => i.key !== key));
      } catch {
        patch(key, { phase: "error", error: "The upload did not finish. Check your connection and try again." });
      }
    },
    [courseId, patch, router],
  );

  // At most CONCURRENCY files in flight; the rest wait their turn (still shown as "Uploading 0%").
  const pump = useCallback(() => {
    while (active.current < CONCURRENCY && queue.current.length > 0) {
      active.current++;
      void (async () => {
        for (let job = queue.current.shift(); job; job = queue.current.shift()) await job();
        active.current--;
      })();
    }
  }, []);

  const add = useCallback(
    (files: FileList | File[]) => {
      const list = Array.from(files);
      const next: Item[] = [];
      list.forEach((file, idx) => {
        const key = crypto.randomUUID();
        const base = { key, name: file.name, size: file.size, progress: 0 };
        if (idx >= remaining) next.push({ ...base, phase: "error", error: "This course has reached its file limit." });
        else if (!extOf(file.name)) next.push({ ...base, phase: "error", error: "Only PDF, DOCX and DOC files can be uploaded." });
        else if (file.size === 0) next.push({ ...base, phase: "error", error: "This file is empty." });
        else if (file.size > MAX_FILE_BYTES) next.push({ ...base, phase: "error", error: `Too large (${formatBytes(file.size)}). The limit is ${formatBytes(MAX_FILE_BYTES)} per file.` });
        else {
          next.push({ ...base, phase: "uploading" });
          queue.current.push(() => run(file, key));
        }
      });
      setItems((all) => [...next, ...all]);
      pump();
    },
    [remaining, run, pump],
  );

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          add(e.dataTransfer.files);
        }}
        className={cn("rounded-xl border border-dashed p-6 text-center transition-colors sm:p-10", dragging ? "border-vermilion bg-vermilion/5" : "border-ink-soft/40 bg-card")}
      >
        <UploadCloud className="mx-auto size-8 text-ink-soft" aria-hidden />
        <p className="mt-3 font-display text-h3">Drop study files here</p>
        <p className="mt-1 text-sm text-ink-soft">PDF, DOCX or DOC · up to {formatBytes(MAX_FILE_BYTES)} each · stored privately</p>
        <button type="button" onClick={() => input.current?.click()} className="mt-5 inline-flex h-10 items-center rounded-lg bg-ink px-5 text-sm font-medium text-paper outline-none hover:bg-ink/85 focus-visible:ring-3 focus-visible:ring-ring/50">
          Choose files
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept=".pdf,.docx,.doc"
          aria-label="Choose study files to upload"
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <ul className="mt-4 space-y-2" aria-live="polite">
          {items.map((i) => (
            <li key={i.key} className={cn("rounded-lg border bg-card p-3 text-sm", i.phase === "error" ? "border-destructive/30" : "border-rule")}>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 truncate font-medium">{i.name}</p>
                {i.phase === "error" ? (
                  <button type="button" aria-label={`Dismiss ${i.name}`} onClick={() => setItems((all) => all.filter((x) => x.key !== i.key))} className="rounded p-1 hover:bg-paper-deep">
                    <X className="size-4" aria-hidden />
                  </button>
                ) : (
                  <span className="shrink-0 text-xs text-ink-soft">{i.phase === "uploading" ? `Uploading ${i.progress}%` : "Reading the text…"}</span>
                )}
              </div>
              {i.phase === "error" ? (
                <p role="alert" className="mt-1 text-destructive">{i.error}</p>
              ) : (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-rule" role="progressbar" aria-valuenow={i.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Upload progress for ${i.name}`}>
                  <div className={cn("h-full bg-vermilion transition-[width]", i.phase === "processing" && "animate-pulse motion-reduce:animate-none")} style={{ width: `${i.progress}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
