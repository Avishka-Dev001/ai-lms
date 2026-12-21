import { randomBytes } from "node:crypto";
import { RETRY_BUDGET_MS, type Difficulty } from "./config";
import { GenerationError } from "./errors";
import { selectInput, type SelectedInput, type SourceMaterial } from "./input";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import { GEMINI_RESPONSE_SCHEMA, modelOutputSchema } from "./schema";
import { normalizeForMatch } from "./text";
import { verifyQuestions, type VerifyResult } from "./verify";

/** The model call, injected so the pipeline is testable without the network. Returns the raw response text. */
export type ModelCall = (req: { system: string; user: string; schema: object; onModel?: (model: string) => void }) => Promise<string>;

export type GenerateOutcome = VerifyResult & { model: string | null; input: Pick<SelectedInput, "totalChars" | "usedChars" | "truncated"> };

/**
 * Prompt → model → parse → verify. One automatic retry for malformed JSON or a transient provider error;
 * quota errors are never retried (a retry would only burn more quota). Throws GenerationError.
 */
export async function generateQuestions(opts: {
  call: ModelCall;
  materials: SourceMaterial[];
  count: number;
  difficulty: Difficulty;
  existingPrompts: string[];
  onModel?: (model: string) => void;
  onPhase?: (phase: "generating" | "verifying") => Promise<void> | void;
}): Promise<GenerateOutcome> {
  const usable = opts.materials.filter((m) => m.text.trim().length > 0);
  if (usable.length === 0) throw new GenerationError("no_material");
  const input = selectInput(usable);
  const user = buildUserPrompt({
    materials: input.materials,
    count: opts.count,
    difficulty: opts.difficulty,
    avoid: opts.existingPrompts,
    boundary: `<<<DATA-${randomBytes(8).toString("hex")}>>>`,
  });

  await opts.onPhase?.("generating");
  let raw: unknown[] | null = null;
  let last: GenerationError | null = null;
  let model: string | null = null;
  const started = Date.now();
  for (let attempt = 1; attempt <= 2 && !raw; attempt++) {
    try {
      const text = await opts.call({ system: SYSTEM_PROMPT, user, schema: GEMINI_RESPONSE_SCHEMA, onModel: (m) => ((model = m), opts.onModel?.(m)) });
      const parsed = modelOutputSchema.safeParse(JSON.parse(text));
      if (!parsed.success) throw new GenerationError("invalid");
      raw = parsed.data.questions;
    } catch (error) {
      last = error instanceof GenerationError ? error : new GenerationError("invalid"); // JSON.parse failure
      // Quota/blocked: a retry only burns quota. Timeout/unavailable: callGemini already tried its fallback model.
      if (last.kind !== "invalid" || Date.now() - started > RETRY_BUDGET_MS) throw last;
    }
  }
  if (!raw) throw last ?? new GenerationError("invalid");

  await opts.onPhase?.("verifying");
  // Quotes are checked against the FULL text of the selected files, not just the sampled part sent to the model.
  const haystack = normalizeForMatch(usable.map((m) => m.text).join("\n"));
  const result = verifyQuestions(raw, { haystack, existingPrompts: opts.existingPrompts, count: opts.count });
  return { ...result, model, input: { totalChars: input.totalChars, usedChars: input.usedChars, truncated: input.truncated } };
}
