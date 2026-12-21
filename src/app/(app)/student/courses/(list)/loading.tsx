import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="mb-10 max-w-2xl space-y-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-12 w-72" /><Skeleton className="h-5 w-full max-w-md" /></div>
      <Skeleton className="mb-8 h-16 w-full" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-60 rounded-xl" />)}</div>
    </div>
  );
}
