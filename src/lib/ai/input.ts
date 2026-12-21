import { CHUNK_CHARS, MAX_INPUT_CHARS } from "./config";

export type SourceMaterial = { id: string; title: string; text: string };
export type SelectedInput = { materials: SourceMaterial[]; totalChars: number; usedChars: number; truncated: boolean };

function chunk(text: string): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > CHUNK_CHARS) {
    let cut = rest.lastIndexOf("\n", CHUNK_CHARS);
    if (cut < CHUNK_CHARS / 2) cut = rest.lastIndexOf(" ", CHUNK_CHARS);
    if (cut < CHUNK_CHARS / 2) cut = CHUNK_CHARS;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest.trim()) out.push(rest);
  return out;
}

/**
 * Keeps the request inside MAX_INPUT_CHARS. Small input is sent whole. Otherwise every material gets a share
 * of the budget proportional to its length, and within a material evenly spaced ~4k-char chunks are kept in
 * their original order, so the whole document is represented instead of only its first pages.
 */
export function selectInput(materials: SourceMaterial[], budget = MAX_INPUT_CHARS): SelectedInput {
  const totalChars = materials.reduce((n, m) => n + m.text.length, 0);
  if (totalChars <= budget) return { materials, totalChars, usedChars: totalChars, truncated: false };

  const picked = materials.map((m) => {
    const share = Math.floor((budget * m.text.length) / totalChars);
    if (m.text.length <= share) return m;
    const chunks = chunk(m.text);
    const keep = Math.max(1, Math.floor(share / CHUNK_CHARS));
    if (keep >= chunks.length) return m;
    const chosen = Array.from({ length: keep }, (_, i) => chunks[Math.floor(((i + 0.5) * chunks.length) / keep)]);
    return { ...m, text: chosen.join("\n[…]\n") };
  });
  return { materials: picked, totalChars, usedChars: picked.reduce((n, m) => n + m.text.length, 0), truncated: true };
}
