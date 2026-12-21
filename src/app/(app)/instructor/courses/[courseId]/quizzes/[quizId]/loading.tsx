import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading quiz">
      <div className="mb-8 space-y-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-12 w-full max-w-lg" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="mb-6 h-10 w-full max-w-sm" />
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid gap-5 rounded-xl border border-rule bg-card p-5 lg:grid-cols-[1fr_20rem]">
            <div className="space-y-3">
              <Skeleton className="h-5 w-4/5" />
              {[0, 1, 2, 3].map((j) => <Skeleton key={j} className="h-9" />)}
            </div>
            <Skeleton className="h-32" />
          </div>
        ))}
      </div>
    </div>
  );
}
