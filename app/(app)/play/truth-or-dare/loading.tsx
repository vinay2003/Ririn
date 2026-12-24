import { Skeleton } from "@/components/ui/skeleton";

export default function TruthOrDareLoading() {
  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-4 p-4">
      <Skeleton className="h-8 w-28 rounded-full" />
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-[420px] w-full rounded-3xl" />
    </div>
  );
}
