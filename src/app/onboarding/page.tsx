import { firstName } from "@/lib/utils";
import type { Metadata } from "next";
import { requireUnassigned } from "@/lib/auth";
import { RolePicker } from "./role-picker";

export const metadata: Metadata = { title: "Choose your role" };

export default async function OnboardingPage() {
  const user = await requireUnassigned();
  const first = firstName(user.name);

  return (
    <div className="container-page py-14 sm:py-20">
      <header className="mb-12 max-w-2xl">
        <p className="eyebrow">Welcome{first ? `, ${first}` : ""} · one last step</p>
        <h1 className="mt-3 text-h1">How will you use Marginalia?</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">
          Pick the role that fits. It decides which workspace you land in.
        </p>
      </header>
      <RolePicker />
    </div>
  );
}
