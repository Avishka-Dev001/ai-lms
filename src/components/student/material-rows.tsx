import { FileText } from "lucide-react";
import { formatBytes } from "@/lib/materials/limits";

type Row = { id: string; title: string; mimeType: string; sizeBytes: number; pageCount: number | null; wordCount: number | null };
const kind = (m: string) => (m === "application/pdf" ? "PDF" : m === "application/msword" ? "DOC" : "DOCX");

export function StudentMaterials({ materials }: { materials: Row[] }) {
  return (
    <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-card">
      {materials.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:p-5">
          <FileText className="size-5 shrink-0 text-ink-soft" aria-hidden />
          <div className="min-w-0 flex-1 basis-48">
            <p className="truncate font-medium">{m.title}</p>
            <p className="mt-1 text-xs text-ink-soft">{kind(m.mimeType)} · {formatBytes(m.sizeBytes)}{m.pageCount != null && ` · ${m.pageCount} ${m.pageCount === 1 ? "page" : "pages"}`}</p>
          </div>
          <div className="flex items-center gap-1">
            {m.mimeType === "application/pdf" && <a href={`/api/materials/${m.id}/file`} target="_blank" rel="noopener" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-paper-deep">View</a>}
            <a href={`/api/materials/${m.id}/file?download=1`} className="rounded-md px-3 py-2 text-sm font-medium hover:bg-paper-deep">Download</a>
          </div>
        </li>
      ))}
    </ul>
  );
}
