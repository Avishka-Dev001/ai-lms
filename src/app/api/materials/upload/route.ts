import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { z } from "zod";
import { findOwnedCourse } from "@/lib/access";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { ALLOWED_MIME_TYPES, MAX_FILE_BYTES, MAX_FILES_PER_COURSE, blobPrefix } from "@/lib/materials/limits";

const PATHNAME = /^materials\/([a-z0-9]{20,40})\/[A-Za-z0-9-]{36}\.(pdf|docx|doc)$/;
const payloadSchema = z.object({ courseId: z.string().min(1).max(60) });

/**
 * Issues a short-lived, single-path upload token so the browser sends the file straight to the
 * private Blob store. The file never passes through our function, which is what keeps large files
 * clear of Vercel's 4.5 MB function request-body limit. The token is only issued after the same
 * auth + role + ownership checks as any other mutation, and it is scoped to one pathname inside the
 * owner's course folder, a size cap and the three allowed content types.
 * The upload-completed webhook is deliberately not used (it cannot reach localhost); the client
 * calls the processMaterial server action instead, which works identically in dev and production.
 */
export async function POST(request: Request) {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return NextResponse.json({ error: who.message }, { status: who.status });

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const payload = payloadSchema.safeParse(safeJson(clientPayload));
        const match = PATHNAME.exec(pathname);
        if (!payload.success || !match || pathname.slice(0, blobPrefix(payload.data.courseId).length) !== blobPrefix(payload.data.courseId)) {
          throw new Error("Invalid upload.");
        }
        const course = await findOwnedCourse(who.user, payload.data.courseId);
        if (!course) throw new Error("Course not found.");
        if ((await db.material.count({ where: { courseId: course.id } })) >= MAX_FILES_PER_COURSE) throw new Error("This course has reached its file limit.");
        return { allowedContentTypes: ALLOWED_MIME_TYPES, maximumSizeInBytes: MAX_FILE_BYTES, addRandomSuffix: false, allowOverwrite: false };
      },
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Upload could not be started." }, { status: 400 });
  }
}

function safeJson(s: string | null): unknown {
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}
