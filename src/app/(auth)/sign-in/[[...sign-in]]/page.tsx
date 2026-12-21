import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignIn } from "@clerk/nextjs";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthShell line="Every question comes with the page it came from.">
      <SignIn />
    </AuthShell>
  );
}
