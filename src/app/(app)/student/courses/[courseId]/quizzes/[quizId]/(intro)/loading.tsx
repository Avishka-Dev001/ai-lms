import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="mb-10 max-w-3xl space-y-3"><Skeleton className="h-4 w-20" /><Skeleton className="h-12 w-full max-w-lg" /></div>
      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]"><Skeleton className="h-96 rounded-xl" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-1">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div></div>
    </div>
  );
}
