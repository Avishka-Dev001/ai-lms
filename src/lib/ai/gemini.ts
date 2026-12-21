import "server-only";
import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { CALL_TIMEOUT_MS, GEMINI_MODELS } from "./config";
import { GenerationError } from "./errors";
import type { ModelCall } from "./generate";

let client: GoogleGenAI | undefined;

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new GenerationError("timeout")), ms))]);

function classify(error: unknown): GenerationError {
  if (error instanceof GenerationError) return error;
  const status = error instanceof ApiError ? error.status : 0;
  console.error("Gemini call failed:", error instanceof Error ? error.name : "unknown", status || "", status === 400 && error instanceof Error ? error.message.slice(0, 240) : "");
  if (status === 429) return new GenerationError("quota");
  if (status === 408 || status === 504) return new GenerationError("timeout");
  return new GenerationError("unavailable");
}

/**
 * Server-only Gemini call (native Gemini API) with structured JSON output. The key comes from serverEnv() only.
 * Overload (503), server timeout or our own 20 s timeout moves on to the fallback model; quota (429) never does.
 */
export const callGemini: ModelCall = async ({ system, user, schema, onModel }) => {
  client ??= new GoogleGenAI({ apiKey: serverEnv().GEMINI_API_KEY });
  let last: GenerationError = new GenerationError("unavailable");
  for (const model of GEMINI_MODELS) {
    try {
      const res = await withTimeout(
        client.models.generateContent({
          model,
          contents: user,
          config: {
            systemInstruction: system,
            responseMimeType: "application/json",
            responseJsonSchema: schema,
            temperature: 0.7,
            maxOutputTokens: 12_000,
            ...(model === GEMINI_MODELS[0] ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          },
        }),
        CALL_TIMEOUT_MS,
      );
      if (res.promptFeedback?.blockReason || res.candidates?.[0]?.finishReason === "SAFETY") throw new GenerationError("blocked");
      if (!res.text) throw new GenerationError("invalid");
      onModel?.(model);
      return res.text;
    } catch (error) {
      last = classify(error);
      if (last.kind === "quota" || last.kind === "blocked" || last.kind === "invalid") throw last;
    }
  }
  throw last;
};
