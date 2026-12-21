import "server-only";
import { db } from "@/lib/db";
import { extractFromBuffer, sniffFileType } from "./extract";
import { MAX_FILE_BYTES } from "./limits";
import { deleteBlobs, readBlob } from "./storage";

/** A row untouched for this long while UPLOADED/PROCESSING belongs to a request that died (tab closed, function killed). */
export const STALE_MS = 2 * 60 * 1000;
/** Recovery gives up on a file after this long and tells the instructor to upload it again. */
const GIVE_UP_MS = 30 * 60 * 1000;
const UPLOAD_GIVE_UP_MS = 15 * 60 * 1000;

const FAIL = {
  unreadable: "Something went wrong while reading this file. Delete it and upload it again.",
  interrupted: "Processing kept getting interrupted. Delete this file and upload it again.",
  missing: "The upload did not finish, so the file is missing. Delete this entry and upload the file again.",
  notReal: "This is not a real PDF or Word document, even though its name says so.",
};

export type ExtractMode = "fresh" | "recover" | "retry";

/**
 * The one place a material goes from UPLOADED to READY/FAILED. Used by the upload action (fresh), by automatic
 * recovery of stale rows (recover) and by the instructor's Retry button (retry).
 * Claiming is a conditional UPDATE, so two requests can never process the same file at once.
 */
export async function extractMaterial(materialId: string, mode: ExtractMode): Promise<"READY" | "FAILED" | "SKIPPED"> {
  const staleBefore = new Date(Date.now() - STALE_MS);
  const claimable =
    mode === "fresh"
      ? [{ status: "UPLOADED" as const }]
      : mode === "retry"
        ? [{ status: "FAILED" as const }, { status: { in: ["UPLOADED", "PROCESSING"] as ("UPLOADED" | "PROCESSING")[] }, updatedAt: { lt: staleBefore } }]
        : [{ status: { in: ["UPLOADED", "PROCESSING"] as ("UPLOADED" | "PROCESSING")[] }, updatedAt: { lt: staleBefore } }];
  const { count } = await db.material.updateMany({ where: { id: materialId, OR: claimable }, data: { status: "PROCESSING", failureReason: null } });
  if (count === 0) return "SKIPPED";

  const row = await db.material.findUnique({ where: { id: materialId }, select: { blobPathname: true, createdAt: true } });
  if (!row) return "SKIPPED";
  const age = Date.now() - row.createdAt.getTime();
  const fail = async (reason: string) => {
    await db.material.update({ where: { id: materialId }, data: { status: "FAILED", failureReason: reason } });
    return "FAILED" as const;
  };

  try {
    if (mode === "recover" && age > GIVE_UP_MS) return await fail(FAIL.interrupted);
    const buf = await readBlob(row.blobPathname, MAX_FILE_BYTES).catch(() => null);
    if (!buf) {
      if (mode === "recover" && age < UPLOAD_GIVE_UP_MS) {
        // The browser may still be uploading: put it back and look again later.
        await db.material.update({ where: { id: materialId }, data: { status: "UPLOADED" } });
        return "SKIPPED";
      }
      return await fail(FAIL.missing);
    }
    const sniffed = sniffFileType(buf);
    if (!sniffed) {
      await deleteBlobs([row.blobPathname]);
      return await fail(FAIL.notReal);
    }
    const result = await extractFromBuffer(buf, sniffed.ext);
    if (!result.ok) return await fail(result.reason);
    await db.material.update({
      where: { id: materialId },
      data: { status: "READY", mimeType: sniffed.mime, sizeBytes: buf.length, extractedText: result.text, wordCount: result.wordCount, pageCount: result.pageCount, injectionFlags: result.flags },
    });
    return "READY";
  } catch (error) {
    console.error("Material processing failed:", error instanceof Error ? error.name : "unknown error");
    return await fail(FAIL.unreadable).catch(() => "FAILED" as const);
  }
}

/** Ids of this course's rows that look abandoned. */
export async function staleMaterialIds(courseId: string): Promise<string[]> {
  const rows = await db.material.findMany({ where: { courseId, status: { in: ["UPLOADED", "PROCESSING"] }, updatedAt: { lt: new Date(Date.now() - STALE_MS) } }, select: { id: true } });
  return rows.map((r) => r.id);
}
