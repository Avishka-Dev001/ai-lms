import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="container-page py-14 sm:py-20" aria-busy="true">
      <div className="mb-12 max-w-2xl space-y-4">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-12 w-full max-w-md" />
        <Skeleton className="h-6 w-full max-w-lg" />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
