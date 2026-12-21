import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="mb-8 space-y-3">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-12 w-full max-w-lg" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>
      <Skeleton className="mb-8 h-10 w-full max-w-sm" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
