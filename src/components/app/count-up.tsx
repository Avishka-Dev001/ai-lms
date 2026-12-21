"use client";

import { useEffect, useState } from "react";

/** Counts a leading integer up from 0 on mount ("14%" → 0%…14%). Non-numeric values and reduced motion render as-is. */
export function CountUp({ value }: { value: string | number }) {
  const text = String(value);
  const m = /^(\d+)(.*)$/.exec(text);
  const target = m ? Number(m[1]) : 0;
  const suffix = m?.[2] ?? "";
  const [n, setN] = useState(target);

  useEffect(() => {
    if (!m || target === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 700);
      setN(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!m) return <>{text}</>;
  return <span aria-label={text}>{n}{suffix}</span>;
}
