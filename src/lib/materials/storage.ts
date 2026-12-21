import "server-only";
import { del, get, list } from "@vercel/blob";
import { blobPrefix } from "./limits";

/** Best-effort blob cleanup; an already-missing blob is fine. Never throws. */
export async function deleteBlobs(pathnames: string[]): Promise<void> {
  if (pathnames.length === 0) return;
  try {
    await del(pathnames);
  } catch (error) {
    console.error("Blob delete failed:", error instanceof Error ? error.name : "unknown error");
  }
}

/** Reads a private blob fully into memory (files are capped at MAX_FILE_BYTES). */
export async function readBlob(pathname: string, maxBytes: number): Promise<Buffer | null> {
  const res = await get(pathname, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return null;
  if (res.blob.size > maxBytes) return null;
  return Buffer.from(await new Response(res.stream).arrayBuffer());
}

/** Removes everything stored under a course, including uploads that were never finalised (tab closed mid-upload). */
export async function deleteCourseBlobs(courseId: string): Promise<void> {
  try {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: blobPrefix(courseId), cursor, limit: 1000 });
      await del(page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  } catch (error) {
    console.error("Course blob cleanup failed:", error instanceof Error ? error.name : "unknown error");
  }
}
