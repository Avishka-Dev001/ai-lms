import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  CLERK_SECRET_KEY: z.string().min(1),
  BLOB_READ_WRITE_TOKEN: z.string().min(1),
  GEMINI_API_KEY: z.string().min(1),
});

let cached: z.infer<typeof schema> | undefined;

/** Validated server-only environment. Throws a readable error naming any missing variable. */
export function serverEnv() {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Missing or invalid environment variables: ${missing}`);
    }
    cached = parsed.data;
  }
  return cached;
}
