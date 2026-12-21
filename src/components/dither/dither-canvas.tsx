"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Bayer 8x8 threshold map, normalised to (0,1). Built by the standard M(2n) = [[4M, 4M+2], [4M+3, 4M+1]] recursion. */
const BAYER = (() => {
  let m = [[0, 2], [3, 1]];
  for (let n = 2; n < 8; n *= 2) {
    const next = Array.from({ length: n * 2 }, () => Array<number>(n * 2).fill(0));
    for (let y = 0; y < n * 2; y++)
      for (let x = 0; x < n * 2; x++) next[y][x] = 4 * m[y % n][x % n] + (y < n ? (x < n ? 0 : 2) : x < n ? 3 : 1);
    m = next;
  }
  return m.flat().map((v) => (v + 0.5) / 64);
})();

const RGB = { ink: [29, 26, 22], moss: [50, 93, 64], vermilion: [198, 67, 42] } as const;
export type DitherColor = keyof typeof RGB;
export type DitherVariant = "flow" | "rings" | "blobs";

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Scalar field in [0,1] per variant; u,v are 0..1, a = width/height. */
function field(variant: DitherVariant, u: number, v: number, t: number, a: number): number {
  if (variant === "rings") {
    const d = Math.hypot((u - 0.5) * a, v - 0.5);
    return clamp((0.5 + 0.5 * Math.sin(d * 20 - t * 1.4)) * (1.15 - d * 1.2));
  }
  if (variant === "blobs") {
    let s = 0;
    for (let i = 0; i < 3; i++) {
      const cx = 0.5 + 0.32 * Math.sin(t * (0.5 + i * 0.23) + i * 2.1);
      const cy = 0.5 + 0.32 * Math.cos(t * (0.41 + i * 0.19) + i * 1.3);
      s += Math.exp(-(((u - cx) * a) ** 2 + (v - cy) ** 2) * 9);
    }
    return clamp(s * 0.9);
  }
  return clamp((0.5 + 0.28 * Math.sin(u * 7 + t) + 0.22 * Math.sin(v * 9 - t * 0.8 + Math.sin(u * 4 + t * 0.5) * 2.2)) * (0.45 + 0.6 * v));
}

type Props = {
  variant?: DitherVariant;
  color?: DitherColor;
  /** Colour used where the field is strongest. */
  accent?: DitherColor;
  /** Ink coverage multiplier. */
  density?: number;
  /** CSS pixels per dither pixel. */
  cell?: number;
  /** CSS aspect-ratio, e.g. "4 / 3". Omit when the parent sets the height. */
  aspect?: string;
  /** "Print in" top-to-bottom on mount. */
  printIn?: boolean;
  /** Ripple under the pointer. */
  ripple?: boolean;
  className?: string;
};

/**
 * Animated 1-bit ordered-dither panel. Renders at 1/cell resolution and scales with `image-rendering: pixelated`.
 * Animation stops while off-screen or in a hidden tab; reduced motion draws one static, fully printed frame.
 */
export function DitherCanvas({ variant = "flow", color = "ink", accent, density = 1, cell = 4, aspect, printIn = true, ripple = true, className }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = wrap.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!box || !canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fg = RGB[color];
    const hi = accent ? RGB[accent] : null;
    let w = 1, h = 1, img = ctx.createImageData(1, 1);
    let raf = 0, visible = true, last = 0;
    const start = performance.now();
    const ptr = { x: 0, y: 0, t0: -1e9 };

    const draw = (now: number) => {
      const t = reduce ? 3 : ((now - start) / 1000) * 0.55;
      const p = reduce || !printIn ? 1 : clamp((now - start) / 2200);
      const reveal = 1 - (1 - p) ** 3;
      const age = (now - ptr.t0) / 1000;
      const a = w / h;
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const th = BAYER[(y & 7) * 8 + (x & 7)];
          let f = field(variant, x / w, v, t, a);
          if (age < 1.4) f += 0.5 * Math.max(0, 1 - Math.abs(Math.hypot(x - ptr.x, y - ptr.y) - age * w * 0.35) / 3) * (1 - age / 1.4);
          const i = (y * w + x) * 4;
          const printed = v < reveal * 1.12 - 0.06 + (th - 0.5) * 0.1;
          if (printed && f * density > th) {
            const c = hi && f > 0.8 ? hi : fg;
            d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
          } else d[i + 3] = 0;
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (now - last >= 50) { last = now; draw(now); }
      raf = requestAnimationFrame(frame);
    };
    const run = () => { if (!reduce && !raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };

    const resize = () => {
      const r = box.getBoundingClientRect();
      w = Math.max(1, Math.ceil(r.width / cell));
      h = Math.max(1, Math.ceil(r.height / cell));
      canvas.width = w;
      canvas.height = h;
      img = ctx.createImageData(w, h);
      draw(performance.now());
    };

    const ro = new ResizeObserver(resize);
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    io.observe(box);
    document.addEventListener("visibilitychange", run);
    const move = (e: PointerEvent) => {
      const now = performance.now();
      if (reduce || !ripple || now - ptr.t0 < 700) return;
      const r = canvas.getBoundingClientRect();
      ptr.x = (e.clientX - r.left) / cell;
      ptr.y = (e.clientY - r.top) / cell;
      ptr.t0 = now;
    };
    canvas.addEventListener("pointermove", move);
    run();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", run);
      canvas.removeEventListener("pointermove", move);
    };
  }, [variant, color, accent, density, cell, printIn, ripple]);

  return (
    <div ref={wrap} className={cn("relative overflow-hidden", className)} style={aspect ? { aspectRatio: aspect } : undefined}>
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full [image-rendering:pixelated]" />
    </div>
  );
}
