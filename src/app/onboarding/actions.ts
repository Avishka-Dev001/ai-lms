"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { assignRoleOnce, getCurrentUser } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";

const schema = z.object({ role: z.enum(["INSTRUCTOR", "STUDENT"]) });

export type ChooseRoleState = { error?: string };

export async function chooseRole(_prev: ChooseRoleState, formData: FormData): Promise<ChooseRoleState> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const parsed = schema.safeParse({ role: formData.get("role") });
  if (!parsed.success) return { error: "Choose Instructor or Student to continue." };

  // If a role already exists this returns the existing one and changes nothing.
  const finalRole = await assignRoleOnce(user, parsed.data.role);
  redirect(ROLE_HOME[finalRole]);
}
