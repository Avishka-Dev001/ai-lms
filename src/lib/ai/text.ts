/** Lenient form used only for comparing a quote with the material: case, punctuation, quote styles and spacing are ignored. */
export function normalizeForMatch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const MIN_QUOTE_WORDS = 5;
export const MIN_QUOTE_CHARS = 25;

/** `haystack` must already be normalised (do it once per material set, not once per question). */
export function quoteInHaystack(quote: string, haystack: string): "ok" | "short" | "missing" {
  const q = normalizeForMatch(quote);
  if (q.length < MIN_QUOTE_CHARS || q.split(" ").length < MIN_QUOTE_WORDS) return "short";
  return haystack.includes(q) ? "ok" : "missing";
}

export const tokens = (s: string) => new Set(normalizeForMatch(s).split(" ").filter((w) => w.length > 2));

export function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared++;
  return shared / (a.size + b.size - shared);
}
