import { Skeleton } from "@/components/ui/skeleton";

export default function PlayLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      <Skeleton className="h-32 w-full rounded-3xl" />
      <div className="flex gap-2">
        <Skeleton className="h-10 w-32 rounded-full" />
        <Skeleton className="h-10 w-32 rounded-full" />
        <Skeleton className="h-10 w-36 rounded-full" />
      </div>
      <Skeleton className="h-80 w-full rounded-3xl" />
      <Skeleton className="h-44 w-full rounded-3xl" />
    </div>
  );
}
