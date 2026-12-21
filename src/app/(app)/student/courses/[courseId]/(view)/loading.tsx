import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="mb-10 max-w-3xl space-y-3"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-40" /><Skeleton className="h-12 w-full max-w-lg" /><Skeleton className="h-5 w-full max-w-md" /></div>
      <div className="grid gap-10 lg:grid-cols-[1fr_16rem]"><Skeleton className="h-80 rounded-xl" /><div className="grid grid-cols-3 gap-3 lg:grid-cols-1">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div></div>
    </div>
  );
}
