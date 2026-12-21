// Pure constants shared by the pipeline, the API routes and the UI. No server-only imports.
/** Best stable Flash first; when it is overloaded or times out the call falls back to the stable Flash-Lite model. The model actually used is stored on each GenerationRun. */
export const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.1-flash-lite"] as const;
export const GEMINI_MODEL = GEMINI_MODELS[0];

export const COUNT_OPTIONS = [5, 10, 15, 20] as const;
export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
export const DIFFICULTY_HINT: Record<Difficulty, string> = {
  EASY: "Direct recall of definitions and stated facts.",
  MEDIUM: "Understanding: explain, compare or apply a stated idea.",
  HARD: "Reasoning: combine ideas or apply them to a new situation.",
};

/** Text sent to the model per request (about 22k tokens). Larger inputs are sampled, see input.ts. */
export const MAX_INPUT_CHARS = 90_000;
export const CHUNK_CHARS = 4_000;

/** Per model attempt. Two attempts (primary + fallback) must fit in the 60 s function limit together with the database work. */
export const CALL_TIMEOUT_MS = 20_000;
/** A malformed answer is only retried while less than this much of the budget is spent. */
export const RETRY_BUDGET_MS = 25_000;
/** Runs stuck RUNNING longer than this (function killed, tab closed mid-run) are marked FAILED. */
export const STALE_RUN_MS = 3 * 60 * 1000;

/** Rate limits per instructor, enforced from GenerationRun rows so they hold across serverless instances. */
export const RATE_LIMIT = { bulkPerHour: 6, singlePerHour: 20, windowMs: 60 * 60 * 1000 } as const;

export const PHASES = [
  { id: "reading", label: "Reading material" },
  { id: "generating", label: "Generating questions" },
  { id: "verifying", label: "Verifying against the source" },
  { id: "saving", label: "Saving for review" },
] as const;

export const REJECTION_LABEL: Record<string, string> = {
  malformed: "malformed output",
  quote_missing: "source quote not found in your material",
  quote_short: "source quote too short to prove anything",
  bad_options: "invalid or repeated answer options",
  vague_option: "used “all/none of the above” style options",
  duplicate: "duplicate of another question",
  refers_to_source: "referred to “the passage” instead of standing alone",
  injection: "contained instruction-like text",
  surplus: "more than the requested count",
};
