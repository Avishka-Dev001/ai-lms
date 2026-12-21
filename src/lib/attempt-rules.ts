/** Pure attempt rules (no DB, no server-only), shared by src/lib/attempts.ts and tests. */
export const GRACE_MS = 15_000;

export type Layout = { questionId: string; optionIds: string[] }[];
export type RandInt = (maxExclusive: number) => number;

export function shuffle<T>(items: readonly T[], rand: RandInt): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random question subset (limit = questionsPerAttempt) with every question's options shuffled. Stored on the attempt, so resume keeps the order. */
export function buildLayout(questions: { id: string; optionIds: string[] }[], limit: number | null, rand: RandInt): Layout {
  const picked = shuffle(questions, rand).slice(0, limit && limit > 0 ? limit : questions.length);
  return picked.map((q) => ({ questionId: q.id, optionIds: shuffle(q.optionIds, rand) }));
}

/** Every answered question must be in the layout and the option must belong to THAT question. */
export function validateAnswers(layout: Layout, answers: Record<string, string | null>): boolean {
  const byQuestion = new Map(layout.map((l) => [l.questionId, new Set(l.optionIds)]));
  return Object.entries(answers).every(([qid, oid]) => byQuestion.has(qid) && (oid === null || byQuestion.get(qid)!.has(oid)));
}

export const onTime = (now: number, expiresAt: number) => now <= expiresAt + GRACE_MS;
export const passed = (score: number, total: number, passPercentage: number) => total > 0 && score * 100 >= passPercentage * total;
export const percent = (score: number, total: number) => (total > 0 ? Math.round((score / total) * 100) : 0);
