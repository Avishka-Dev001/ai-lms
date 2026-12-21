import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "ink" | "moss" | "vermilion";
const TEXT: Record<Tone, string> = { ink: "text-ink", moss: "text-moss", vermilion: "text-vermilion" };
const HEX: Record<Tone, string> = { ink: "#1d1a16", moss: "#325d40", vermilion: "#c6432a" };

/** Thin dither divider: three rows of falling density, fading out to one side. */
export function DitherBand({ tone = "ink", flip = false, className }: { tone?: Tone; flip?: boolean; className?: string }) {
  return (
    <div aria-hidden data-flip={flip} className={cn("dither-band w-full", TEXT[tone], className)}>
      <div className="dither-row" />
      <div className="dither-row" data-d="25" />
      <div className="dither-row" data-d="12" />
    </div>
  );
}

/** Progress bar with a checkerboard fill. `indeterminate` marches the dots instead of showing a width. */
export function DitherProgress({ value, tone = "vermilion", indeterminate = false, label, className }: { value: number; tone?: Tone; indeterminate?: boolean; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : pct}
      className={cn("h-2.5 overflow-hidden rounded-[2px] border border-rule bg-paper", className)}
    >
      <div className={cn("dither-fill h-full transition-[width] duration-500", TEXT[tone], indeterminate && "dither-march")} style={{ width: indeterminate ? "100%" : `${pct}%` }} />
    </div>
  );
}

/** Score ring: the arc is a checkerboard-filled stroke over a sparse dotted track. Children render in the centre. */
export function DitherRing({ value, tone = "moss", size = 132, children }: { value: number; tone?: Tone; size?: number; children?: ReactNode }) {
  const stroke = 16;
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const to = len * (1 - Math.max(0, Math.min(100, value)) / 100);
  const id = `ring-${tone}`;
  return (
    <div className={cn("relative inline-grid place-items-center", TEXT[tone])} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" shapeRendering="crispEdges" aria-hidden>
        <defs>
          <pattern id={`${id}-f`} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="2" height="2" fill={HEX[tone]} />
            <rect x="2" y="2" width="2" height="2" fill={HEX[tone]} />
          </pattern>
          <pattern id={`${id}-t`} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="2" height="2" fill={HEX.ink} opacity="0.35" />
          </pattern>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id}-t)`} strokeWidth={stroke} />
        <circle
          className="ring-arc"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id}-f)`}
          strokeWidth={stroke}
          strokeDasharray={len}
          strokeDashoffset={to}
          style={{ "--ring-len": len, "--ring-to": to } as React.CSSProperties}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

const GRIDS = {
  docs: [
    "................",
    "..############..",
    "..#::::::::::#..",
    "..#:########:#..",
    "..#::::::::::#..",
    "..#:######:::#..",
    "..#::::::::::#..",
    "..#:#####o:::#..",
    "..#::::::::::#..",
    "..############..",
    "...:.:.:.:.:.:..",
    "................",
  ],
  quiz: [
    "................",
    "..####..#######.",
    "..#oo#..:::::...",
    "..####..........",
    "..####..#####...",
    "..#::#..:::.....",
    "..####..........",
    "..####..########",
    "..#::#..::::::..",
    "..####..........",
    "................",
    "................",
  ],
  chart: [
    "................",
    "..............#.",
    "..............#:",
    "..........#...#:",
    "..........#:..#:",
    "......#...#:..#o",
    "......#:..#:..#:",
    "..#...#:..#:..#:",
    "..#:..#:..#:..#:",
    "..#:..#:..#:..#:",
    "################",
    "................",
  ],
} as const;
export type ArtVariant = keyof typeof GRIDS;

/** Small pixel illustration for empty states. '#' ink, 'o' vermilion, ':' 50% dither. */
export function DitherArt({ variant = "docs", className }: { variant?: ArtVariant; className?: string }) {
  const rects: ReactNode[] = [];
  GRIDS[variant].forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === "#" || c === "o" || (c === ":" && (x + y) % 2 === 0)) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={c === "o" ? HEX.vermilion : HEX.ink} />);
    }),
  );
  return (
    <svg viewBox="0 0 16 12" shapeRendering="crispEdges" aria-hidden className={cn("h-12 w-16 shrink-0", className)}>
      {rects}
    </svg>
  );
}
