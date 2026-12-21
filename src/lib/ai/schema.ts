import { z } from "zod";

/** What one question must look like, whoever wrote it (model or instructor). Used on the server for every write. */
export const questionFieldsSchema = z
  .object({
    prompt: z.string().trim().min(15, "The question needs at least 15 characters.").max(400, "The question can be at most 400 characters."),
    options: z
      .array(z.string().trim().min(1, "Every option needs text.").max(200, "An option can be at most 200 characters."))
      .length(4, "Provide exactly 4 options."),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(10, "The explanation needs at least 10 characters.").max(700, "The explanation can be at most 700 characters."),
  })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase().replace(/\s+/g, " "))).size === 4, { message: "The 4 options must all be different.", path: ["options"] });

/** Model output. The quote bounds are generous; the real check is that it exists in the material. */
export const rawQuestionSchema = z.object({
    prompt: z.string(),
    options: z.array(z.string()).length(4),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string(),
    sourceQuote: z.string().min(1).max(600),
});

export const modelOutputSchema = z.object({ questions: z.array(z.unknown()).min(1).max(30) });

// Schema handed to Gemini (structured output). Mirrors rawQuestionSchema; bounds guide the model.
export const GEMINI_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "The question stem. Must make sense without seeing the material." },
          options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4, description: "Exactly four distinct answer options." },
          correctIndex: { type: "integer", minimum: 0, maximum: 3, description: "Zero-based index of the single correct option." },
          explanation: { type: "string", description: "One to three sentences saying why the answer is correct." },
          sourceQuote: { type: "string", description: "An exact, word-for-word passage copied from the material that proves the answer (8 to 60 words)." },
        },
        required: ["prompt", "options", "correctIndex", "explanation", "sourceQuote"],
      },
    },
  },
  required: ["questions"],
} as const;
