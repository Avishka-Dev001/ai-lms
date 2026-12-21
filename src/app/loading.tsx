import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the landing hero so the page doesn't jump when content streams in.
export default function Loading() {
  return (
    <div className="container-page grid gap-14 py-16 sm:py-24 lg:grid-cols-[1.05fr_1fr]" aria-busy="true">
      <div className="space-y-6">
        <Skeleton className="h-3 w-64" />
        <Skeleton className="h-14 w-full max-w-lg sm:h-20" />
        <Skeleton className="h-14 w-4/5 max-w-md sm:h-20" />
        <Skeleton className="h-20 w-full max-w-xl" />
        <div className="flex gap-3">
          <Skeleton className="h-11 w-48" />
          <Skeleton className="h-11 w-40" />
        </div>
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}
