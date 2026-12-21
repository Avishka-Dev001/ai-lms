import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUp } from "@clerk/nextjs";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <AuthShell line="Your notes go in. Quizzes with citations come out.">
      <SignUp />
    </AuthShell>
  );
}
