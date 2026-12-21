import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="mb-10 max-w-2xl space-y-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-12 w-72" /></div>
      <div className="mb-10 grid grid-cols-3 gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
