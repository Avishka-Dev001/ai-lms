import type { ReactNode } from "react";
import { DitherCanvas } from "@/components/dither/dither-canvas";

/** Split auth layout: dither brand panel + form. Stacks on mobile with a short panel on top. */
export function AuthShell({ line, children }: { line: string; children: ReactNode }) {
  return (
    <div className="grid lg:min-h-[calc(100dvh-8rem)] lg:grid-cols-2">
      <aside className="relative min-h-40 border-b border-rule bg-paper-deep lg:border-b-0 lg:border-r">
        <DitherCanvas variant="blobs" accent="vermilion" color="moss" className="absolute inset-0" />
        <div className="relative flex h-full flex-col justify-end p-6 sm:p-10">
          <p className="print-label w-fit bg-paper px-2 py-1 text-ink">Marginalia</p>
          <p className="mt-3 max-w-sm bg-paper/90 p-3 font-display text-2xl leading-snug sm:text-3xl">{line}</p>
        </div>
      </aside>
      <div className="flex items-center justify-center px-5 py-10 sm:py-14">{children}</div>
    </div>
  );
}
