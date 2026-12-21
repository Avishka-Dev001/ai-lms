import { NextResponse } from "next/server";
import { findOwnedRun } from "@/lib/access";
import { expireStaleRuns } from "@/lib/ai/run";
import { authorize } from "@/lib/auth";

/** Instructor + ownership. Live status of one generation run (polled by the progress view). */
export async function GET(_req: Request, ctx: RouteContext<"/api/generations/[runId]">) {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return NextResponse.json({ error: who.message }, { status: who.status });
  const { runId } = await ctx.params;
  let run = await findOwnedRun(who.user, runId);
  if (!run) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (run.status === "RUNNING") {
    await expireStaleRuns({ id: run.id });
    run = (await findOwnedRun(who.user, runId)) ?? run;
  }
  return NextResponse.json(
    { status: run.status, phase: run.phase, accepted: run.acceptedCount, rejected: run.rejectedCount, requested: run.requestedCount, error: run.failureReason },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
