import { AlertTriangle, CheckCircle2, FileText, LoaderCircle, XCircle } from "lucide-react";
import type { Material } from "@/generated/prisma/client";
import type { InjectionFlag } from "@/lib/materials/injection";
import { formatBytes } from "@/lib/materials/limits";
import { DeleteMaterial } from "./delete-material";
import { RetryMaterial } from "./retry-material";

export type MaterialView = Pick<Material, "id" | "title" | "fileName" | "mimeType" | "sizeBytes" | "status" | "wordCount" | "pageCount" | "failureReason" | "injectionFlags" | "createdAt">;

const STATUS = {
  READY: { label: "Ready", Icon: CheckCircle2, tone: "text-moss" },
  PROCESSING: { label: "Processing", Icon: LoaderCircle, tone: "text-ink-soft" },
  UPLOADED: { label: "Processing", Icon: LoaderCircle, tone: "text-ink-soft" },
  FAILED: { label: "Failed", Icon: XCircle, tone: "text-destructive" },
} as const;

export function MaterialList({ materials }: { materials: MaterialView[] }) {
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
      {materials.map((m) => {
        const s = STATUS[m.status];
        const flags = (Array.isArray(m.injectionFlags) ? m.injectionFlags : []) as InjectionFlag[];
        const processing = m.status === "PROCESSING" || m.status === "UPLOADED";
        return (
          <li key={m.id} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
              <FileText className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-medium">{m.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                  <span className={`inline-flex items-center gap-1 font-medium ${s.tone}`}>
                    <s.Icon className={`size-3.5 ${processing ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden />
                    {s.label}
                  </span>
                  <span>{m.mimeType === "application/pdf" ? "PDF" : m.mimeType === "application/msword" ? "DOC" : "DOCX"} · {formatBytes(m.sizeBytes)}</span>
                  {m.wordCount != null && <span>{m.wordCount.toLocaleString()} words</span>}
                  {m.pageCount != null && <span>{m.pageCount} {m.pageCount === 1 ? "page" : "pages"}</span>}
                </p>
              </div>
              <div className="-ml-2 flex shrink-0 items-center gap-1 pl-8 sm:ml-0 sm:pl-0">
                {m.mimeType === "application/pdf" && (
                  <a href={`/api/materials/${m.id}/file`} target="_blank" rel="noopener" className="rounded-md px-2 py-1.5 text-xs font-medium hover:bg-paper-deep">View</a>
                )}
                <a href={`/api/materials/${m.id}/file?download=1`} className="rounded-md px-2 py-1.5 text-xs font-medium hover:bg-paper-deep">Download</a>
                <DeleteMaterial id={m.id} name={m.title} />
              </div>
            </div>
            {m.status === "FAILED" && m.failureReason && (
              <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm leading-relaxed">
                <p className="min-w-0 flex-1 basis-60">{m.failureReason}</p>
                <RetryMaterial id={m.id} name={m.title} />
              </div>
            )}
            {flags.length > 0 && (
              <div role="status" className="mt-3 rounded-lg border border-vermilion/35 bg-vermilion/5 px-3 py-3 text-sm">
                <p className="flex items-center gap-2 font-medium text-vermilion">
                  <AlertTriangle className="size-4" aria-hidden />
                  Possible AI-instruction text found. Please review this file.
                </p>
                <p className="mt-1 text-ink-soft">This is only a warning, so the file stays usable. Some passages look written to instruct an AI rather than teach students. Quizzes treat all material as plain content, but check the file is what you meant to upload.</p>
                <ul className="mt-2 space-y-2">
                  {flags.map((f) => (
                    <li key={f.rule} className="text-xs leading-relaxed">
                      <span className="font-medium">{f.label}.</span> <q className="text-ink-soft">{f.excerpt}</q>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
