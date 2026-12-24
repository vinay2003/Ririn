import { Skeleton } from "@/components/ui/skeleton";

export default function DynamicGameLoading() {
  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-3 p-4">
      <Skeleton className="h-10 w-52 rounded-full" />
      <Skeleton className="flex-1 min-h-[420px] rounded-3xl" />
    </div>
  );
}
