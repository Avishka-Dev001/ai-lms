import { Hero } from "@/components/landing/hero";
import { Cta, Faq, Guardrails, HowItWorks, Roles } from "@/components/landing/sections";

export default function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <Guardrails />
      <Roles />
      <Faq />
      <Cta />
    </>
  );
}
