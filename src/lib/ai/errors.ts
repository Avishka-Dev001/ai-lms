export type GenerationErrorKind = "quota" | "timeout" | "unavailable" | "blocked" | "invalid" | "no_material";

const MESSAGES: Record<GenerationErrorKind, string> = {
  quota: "The AI service has reached its usage limit for now. Please try again in a few minutes. Your quiz and questions are safe.",
  timeout: "The AI service took too long to answer. Nothing was changed; please try again.",
  unavailable: "The AI service is temporarily unavailable. Nothing was changed; please try again shortly.",
  blocked: "The AI service declined to write questions from this material. Try different material.",
  invalid: "The AI returned an answer we could not trust, twice. Nothing was added; please try again.",
  no_material: "None of the selected files has readable text any more. Choose another file.",
};

/** Carries a client-safe message; internal details are never put in it. */
export class GenerationError extends Error {
  constructor(readonly kind: GenerationErrorKind) {
    super(MESSAGES[kind]);
  }
}
