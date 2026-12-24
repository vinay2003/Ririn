"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const LoadingStage = () => (
  <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-3 p-4">
    <Skeleton className="h-10 w-48 rounded-full" />
    <Skeleton className="flex-1 min-h-[420px] rounded-3xl" />
  </div>
);

const PairChoiceGame = dynamic(
  () => import("./pair-choice-game").then((m) => m.PairChoiceGame),
  { ssr: false, loading: LoadingStage }
);
const LoveWheelGame = dynamic(
  () => import("./love-wheel-game").then((m) => m.LoveWheelGame),
  { ssr: false, loading: LoadingStage }
);
const NeverHaveIEverGame = dynamic(
  () => import("./never-have-i-ever-game").then((m) => m.NeverHaveIEverGame),
  { ssr: false, loading: LoadingStage }
);
const LoveQuizGame = dynamic(
  () => import("./love-quiz-game").then((m) => m.LoveQuizGame),
  { ssr: false, loading: LoadingStage }
);
const MemoryMatchGame = dynamic(
  () => import("./memory-match-game").then((m) => m.MemoryMatchGame),
  { ssr: false, loading: LoadingStage }
);

export function GameLauncher({
  slug,
  galleryPhotos = [],
}: {
  slug: string;
  galleryPhotos?: Array<{ id: string; url: string; caption?: string }>;
}) {
  switch (slug) {
    case "would-you-rather":
      return <PairChoiceGame variant="would-you-rather" />;
    case "this-or-that":
      return <PairChoiceGame variant="this-or-that" />;
    case "most-likely-to":
      return <PairChoiceGame variant="most-likely-to" />;
    case "spin-love-wheel":
      return <LoveWheelGame />;
    case "never-have-i-ever":
      return <NeverHaveIEverGame />;
    case "love-quiz":
      return <LoveQuizGame />;
    case "memory-match":
      return <MemoryMatchGame galleryPhotos={galleryPhotos} />;
    default:
      return null;
  }
}
