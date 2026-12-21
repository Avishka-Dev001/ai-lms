// Shared by the browser (pre-checks) and the server (authoritative checks).
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES_PER_COURSE = 25;

export const FILE_TYPES = {
  pdf: { mime: "application/pdf", label: "PDF" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", label: "Word (.docx)" },
  doc: { mime: "application/msword", label: "Word (.doc)" },
} as const;

export type FileExt = keyof typeof FILE_TYPES;

export const ALLOWED_MIME_TYPES: string[] = Object.values(FILE_TYPES).map((t) => t.mime);

export function extOf(fileName: string): FileExt | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return ext in FILE_TYPES ? (ext as FileExt) : null;
}

export function blobPrefix(courseId: string) {
  return `materials/${courseId}/`;
}

export function formatBytes(n: number) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}
