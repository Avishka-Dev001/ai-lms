import { Skeleton } from "@/components/ui/skeleton";

// Matches the overview layout: header, stat cards, empty-state panel.
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="mb-10 max-w-2xl space-y-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="mt-10 h-72 rounded-xl" />
    </div>
  );
}
