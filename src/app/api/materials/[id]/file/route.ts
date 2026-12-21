import { get } from "@vercel/blob";
import { authorizeMaterialAccess } from "@/lib/access";

const DENIED = { 401: "Sign in to continue.", 403: "You do not have access to this file.", 404: "File not found." } as const;

/** Streams a private blob after a permission check. The blob URL/pathname is never sent to the browser. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const access = await authorizeMaterialAccess(id);
  if (!access.ok) return Response.json({ error: DENIED[access.status] }, { status: access.status, headers: { "Cache-Control": "private, no-store" } });

  const { material } = access;
  const blob = await get(material.blobPathname, { access: "private", useCache: false }).catch(() => null);
  if (!blob || blob.statusCode !== 200) return Response.json({ error: DENIED[404] }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

  const download = new URL(request.url).searchParams.get("download") === "1";
  const inline = !download && material.mimeType === "application/pdf";
  const safeName = material.fileName.replace(/[^\w.\- ]+/g, "_").slice(0, 150) || "material";
  return new Response(blob.stream, {
    headers: {
      "Content-Type": material.mimeType,
      "Content-Length": String(material.sizeBytes),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(material.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
