export function PageHeader({ eyebrow, title, lead }: { eyebrow: string; title: string; lead: string }) {
  return (
    <header className="fade-up mb-10 max-w-2xl">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 text-h1">{title}</h1>
      <p className="mt-3 leading-relaxed text-ink-soft">{lead}</p>
    </header>
  );
}
