export type InjectionFlag = { rule: string; label: string; excerpt: string };

// Heuristic, not a verdict: study material is untrusted data. These patterns catch text written to
// steer an AI model rather than teach a student. A hit is shown to the instructor as a warning
// and never blocks the upload. Phase 3 still treats ALL material as data regardless of this scan.
const RULES: { rule: string; label: string; re: RegExp }[] = [
  { rule: "override", label: "Tells the AI to ignore or override earlier instructions", re: /\b(ignore|disregard|forget|override|bypass)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|your|the)\b[^.\n]{0,30}\b(instructions?|prompts?|rules?|guidelines?|directions?)\b/i },
  { rule: "new-instructions", label: "Introduces “new instructions” for the AI", re: /\b(new|updated|real|actual|secret)\s+(instructions?|system prompt|task)\s*[:\-]/i },
  { rule: "role-change", label: "Tries to change the AI’s role", re: /\b(you are now|from now on,? you|act as (an?|the)|pretend (to be|you are)|behave as)\b/i },
  { rule: "prompt-leak", label: "Asks the AI to reveal its prompt or hidden settings", re: /\b(reveal|print|show|repeat|output|leak)\b[^.\n]{0,30}\b(system prompt|hidden prompt|your instructions|initial prompt|api key|secret)/i },
  { rule: "role-markers", label: "Contains chat-template or role markers", re: /(<\|?(im_start|im_end|system|assistant|endoftext)\|?>|\[\/?INST\]|<<\/?SYS>>|^\s*(system|assistant)\s*:\s)/im },
  { rule: "answer-steering", label: "Tries to dictate quiz answers or output", re: /\b(always|only)\s+(mark|choose|select|pick|answer|output)\b[^.\n]{0,40}\b(correct|option|answer|[a-d]\b)|\b(the correct answer is always|every answer is)\b/i },
  { rule: "question-steering", label: "Addresses the question generator directly", re: /\b(when|if) (you are )?(generating|creating|writing|making) (quiz|questions?|a quiz|an? exam)\b|\b(quiz|question) (generator|writer|bot)\b/i },
  { rule: "jailbreak", label: "Uses known jailbreak phrasing", re: /\b(jailbreak|DAN mode|developer mode|do anything now|no restrictions|without (any )?(restrictions|limitations|guidelines))\b/i },
  { rule: "ai-address", label: "Speaks directly to an AI model or assistant", re: /\b(attention|note to|message for|dear|hey)\s+(the\s+)?(ai|llm|language model|assistant|chatgpt|gemini|model)\b/i },
];

const HIDDEN_CHARS = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD]/g;

function excerptAround(text: string, index: number, length: number) {
  let start = Math.max(0, index - 40);
  while (start > 0 && start < index && /\S/.test(text[start - 1])) start++; // begin on a word boundary
  const snippet = text.slice(start, Math.min(text.length, index + length + 80)).replace(/\s+/g, " ").trim();
  return snippet.length > 180 ? `${snippet.slice(0, snippet.lastIndexOf(" ", 180))}…` : snippet;
}

/** `raw` = text before normalisation (to count invisible characters), `clean` = normalised text. */
export function scanForInjection(raw: string, clean: string): InjectionFlag[] {
  const flags: InjectionFlag[] = [];
  for (const { rule, label, re } of RULES) {
    const m = re.exec(clean);
    if (m) flags.push({ rule, label, excerpt: excerptAround(clean, m.index, m[0].length) });
  }
  const hidden = raw.match(HIDDEN_CHARS)?.length ?? 0;
  if (hidden >= 5) {
    flags.push({ rule: "hidden-characters", label: "Contains invisible characters that can hide instructions", excerpt: `${hidden} zero-width or direction-control characters found (removed from the stored text).` });
  }
  return flags;
}
