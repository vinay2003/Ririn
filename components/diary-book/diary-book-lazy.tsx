"use client";

import dynamic from "next/dynamic";
import type { ComfortNoteRow, DiaryEntry, SignedPhoto } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";

const DiaryBook = dynamic(
  () => import("./diary-book").then((mod) => mod.DiaryBook),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[1180px] flex-col gap-3 px-3 py-3 sm:px-5">
        <div className="flex gap-2 overflow-hidden">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-20 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
        <Skeleton className="flex-1 rounded-3xl" />
        <Skeleton className="h-12 w-full rounded-2xl" />
      </div>
    ),
  }
);

export function DiaryBookLazy(props: {
  milestonePhotos: SignedPhoto[];
  comfortNotes: ComfortNoteRow[];
  recentEntries: DiaryEntry[];
}) {
  return <DiaryBook {...props} />;
}
