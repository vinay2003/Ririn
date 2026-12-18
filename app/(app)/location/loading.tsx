import { Skeleton } from "@/components/ui/skeleton";

export default function LocationLoading() {
  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3 p-3 sm:p-4 lg:flex-row">
      <Skeleton className="h-64 w-full rounded-2xl lg:h-full lg:w-[330px]" />
      <Skeleton className="min-h-[260px] flex-1 rounded-2xl" />
    </div>
  );
}
