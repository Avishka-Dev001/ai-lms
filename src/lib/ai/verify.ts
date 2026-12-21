import { scanForInjection } from "../materials/injection";
import { questionFieldsSchema, rawQuestionSchema } from "./schema";
import { normalizeForMatch, quoteInHaystack, similarity, tokens } from "./text";

export type VerifiedQuestion = {
  prompt: string;
  explanation: string;
  sourceExcerpt: string;
  /** Final display order; exactly one has isCorrect. */
  options: { text: string; isCorrect: boolean }[];
};

export type VerifyResult = { accepted: VerifiedQuestion[]; rejections: Record<string, number>; rejectedCount: number };

const VAGUE_OPTION = /\b(all|none|both|neither)\s+of\s+(the\s+)?(above|these|them)\b|\b(both|either)\s+[a-d]\s+(and|or)\s+[a-d]\b|\boption\s+[a-d]\b/i;
const REFERS_TO_SOURCE = /\b(according to|based on|as (stated|described|mentioned) in|in) (the|this) (passage|text|excerpt|material|document|reading|author)\b|\bthe author\b/i;
const DUPLICATE_AT = 0.7;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Spreads correct answers evenly over positions A–D (shuffled order), so no position is predictable. */
function placeCorrect(items: { options: string[]; correctIndex: number }[]): { text: string; isCorrect: boolean }[][] {
  const targets = shuffle(items.map((_, i) => i % 4));
  return items.map((q, i) => {
    const correct = q.options[q.correctIndex];
    const others = shuffle(q.options.filter((_, j) => j !== q.correctIndex));
    const out = others.map((text) => ({ text, isCorrect: false }));
    out.splice(targets[i], 0, { text: correct, isCorrect: true });
    return out;
  });
}

/**
 * The verifier. Every model question must pass ALL checks or it is dropped with a counted reason:
 * schema, 4 unique options, no vague options, stands alone, no instruction-like text, verbatim quote
 * present in the material, not a duplicate of another or an existing question.
 * `haystack` is normalizeForMatch(all selected material text).
 */
export function verifyQuestions(raw: unknown[], opts: { haystack: string; existingPrompts: string[]; count: number }): VerifyResult {
  const rejections: Record<string, number> = {};
  const reject = (reason: string) => void (rejections[reason] = (rejections[reason] ?? 0) + 1);
  const kept: { fields: { prompt: string; explanation: string; options: string[]; correctIndex: number }; quote: string }[] = [];
  const seen = opts.existingPrompts.map(tokens);

  for (const item of raw) {
    const parsed = rawQuestionSchema.safeParse(item);
    if (!parsed.success) {
      reject("malformed");
      continue;
    }
    const q = parsed.data;
    const fields = questionFieldsSchema.safeParse(q);
    if (!fields.success) {
      reject(fields.error.issues.some((i) => i.path[0] === "options") ? "bad_options" : "malformed");
      continue;
    }
    const f = fields.data;
    if (f.options.some((o) => VAGUE_OPTION.test(o))) reject("vague_option");
    else if (REFERS_TO_SOURCE.test(f.prompt)) reject("refers_to_source");
    else if (scanForInjection("", [f.prompt, ...f.options, f.explanation, q.sourceQuote].join("\n")).length > 0) reject("injection");
    else {
      const quote = quoteInHaystack(q.sourceQuote, opts.haystack);
      if (quote !== "ok") reject(quote === "short" ? "quote_short" : "quote_missing");
      else {
        const t = tokens(f.prompt);
        if (seen.some((s) => similarity(s, t) >= DUPLICATE_AT)) reject("duplicate");
        else {
          seen.push(t);
          kept.push({ fields: f, quote: q.sourceQuote.trim() });
        }
      }
    }
  }

  const surplus = Math.max(0, kept.length - opts.count);
  if (surplus) rejections.surplus = surplus;
  const final = kept.slice(0, opts.count);
  const placed = placeCorrect(final.map((k) => k.fields));
  const accepted = final.map((k, i) => ({ prompt: k.fields.prompt, explanation: k.fields.explanation, sourceExcerpt: k.quote, options: placed[i] }));
  const rejectedCount = Object.values(rejections).reduce((a, b) => a + b, 0);
  return { accepted, rejections, rejectedCount };
}

export { normalizeForMatch };
