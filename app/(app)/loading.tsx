import { Skeleton } from "@/components/ui/skeleton";

export default function HomeLoading() {
  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1180px] flex-col gap-3 px-3 py-3 sm:px-5">
      <div className="flex gap-2 overflow-hidden">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="hidden h-9 w-20 rounded-full sm:block" />
      </div>
      <Skeleton className="flex-1 rounded-3xl" />
      <Skeleton className="h-12 w-full rounded-2xl" />
    </div>
  );
}
