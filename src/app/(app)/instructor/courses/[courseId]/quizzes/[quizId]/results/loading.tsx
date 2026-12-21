import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="mb-8 space-y-3"><Skeleton className="h-4 w-28" /><Skeleton className="h-12 w-full max-w-lg" /></div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      <Skeleton className="mt-10 h-64 rounded-xl" />
    </div>
  );
}
