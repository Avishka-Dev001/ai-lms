import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";

/** Post-sign-in dispatcher: sends each user to the right place. Renders nothing. */
export default async function DashboardRedirect() {
  const user = await requireUser();
  redirect(user.role ? ROLE_HOME[user.role] : "/onboarding");
}
