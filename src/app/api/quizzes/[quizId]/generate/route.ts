import { NextResponse } from "next/server";
import { after } from "next/server";
import { findOwnedQuiz, isQuizEditable } from "@/lib/access";
import { executeRun, startRun } from "@/lib/ai/run";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSchema } from "@/lib/quizzes/inputs";

// Generation continues in after() once the 202 is sent, so it must be allowed to run this long.
export const maxDuration = 60;

/** Instructor + ownership. Starts a generation run and returns its id; progress is polled from /api/generations/[runId]. */
export async function POST(request: Request, ctx: RouteContext<"/api/quizzes/[quizId]/generate">) {
  const who = await authorize("INSTRUCTOR");
  if (!who.ok) return NextResponse.json({ error: who.message }, { status: who.status });
  const quiz = await findOwnedQuiz(who.user, (await ctx.params).quizId);
  if (!quiz) return NextResponse.json({ error: "That quiz no longer exists." }, { status: 404 });
  if (!(await isQuizEditable(quiz.id))) return NextResponse.json({ error: "This quiz is published or has student attempts, so its questions are locked." }, { status: 409 });

  const body = generateSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Choose a question count and difficulty from the options offered." }, { status: 400 });

  const ready = await db.quizMaterial.count({ where: { quizId: quiz.id, material: { status: "READY", extractedText: { not: null } } } });
  if (ready === 0) return NextResponse.json({ error: "This quiz has no readable material left. Create a new quiz from a ready file." }, { status: 422 });

  const started = await startRun(who.user, quiz.id, body.data.count, body.data.difficulty);
  if (!started.ok) return NextResponse.json({ error: started.message }, { status: started.status });
  after(() => executeRun(started.runId, quiz.id, body.data.count, body.data.difficulty));
  return NextResponse.json({ runId: started.runId }, { status: 202 });
}
