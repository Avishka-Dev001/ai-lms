import { NextResponse } from "next/server";
import { regenerateQuestion } from "@/lib/ai/run";
import { authorize } from "@/lib/auth";

export const maxDuration = 60;

/** Instructor + ownership (checked inside regenerateQuestion). Replaces one unedited, unapproved AI question. */
export async function POST(_req: Request, ctx: RouteContext<"/api/questions/[questionId]/regenerate">) {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return NextResponse.json({ error: who.message }, { status: who.status });
  const result = await regenerateQuestion(who.user, (await ctx.params).questionId);
  return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.message }, { status: result.status });
}
