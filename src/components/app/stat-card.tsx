import { CountUp } from "./count-up";

export function StatCard({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <div className="fade-up lift rounded-xl border border-rule bg-card p-5">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-3 font-display text-5xl leading-none tabular-nums"><CountUp value={value} /></dd>
      <p className="mt-3 text-xs leading-relaxed text-ink-soft">{hint}</p>
    </div>
  );
}
