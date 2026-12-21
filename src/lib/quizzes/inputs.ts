import { z } from "zod";
import { COUNT_OPTIONS, DIFFICULTIES } from "@/lib/ai/config";

export const generateSchema = z.object({
  count: z.number().refine((n) => (COUNT_OPTIONS as readonly number[]).includes(n), "Choose one of the offered question counts."),
  difficulty: z.enum(DIFFICULTIES),
});

export const createQuizSchema = z.object({
  courseId: z.string().min(1).max(60),
  title: z.string().trim().min(3, "The title needs at least 3 characters.").max(100, "The title can be at most 100 characters."),
  materialIds: z.array(z.string().min(1).max(60)).min(1, "Select at least one file.").max(25),
});
