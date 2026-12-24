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
const TicTacToeGame = dynamic(
  () => import("./tic-tac-toe-game").then((m) => m.TicTacToeGame),
  { ssr: false, loading: LoadingStage }
);
const ConnectFourGame = dynamic(
  () => import("./connect-four-game").then((m) => m.ConnectFourGame),
  { ssr: false, loading: LoadingStage }
);
const RpsGame = dynamic(
  () => import("./rps-game").then((m) => m.RpsGame),
  { ssr: false, loading: LoadingStage }
);
const ReactionSpeedGame = dynamic(
  () => import("./reaction-speed-game").then((m) => m.ReactionSpeedGame),
  { ssr: false, loading: LoadingStage }
);
const NumberGuessGame = dynamic(
  () => import("./number-guess-game").then((m) => m.NumberGuessGame),
  { ssr: false, loading: LoadingStage }
);
const DrawAndGuessGame = dynamic(
  () => import("./draw-and-guess-game").then((m) => m.DrawAndGuessGame),
  { ssr: false, loading: LoadingStage }
);
const CreativePromptsGame = dynamic(
  () => import("./creative-prompts-game").then((m) => m.CreativePromptsGame),
  { ssr: false, loading: LoadingStage }
);
const PartnerSyncGame = dynamic(
  () => import("./partner-sync-game").then((m) => m.PartnerSyncGame),
  { ssr: false, loading: LoadingStage }
);
const WordAssociationGame = dynamic(
  () => import("./word-association-game").then((m) => m.WordAssociationGame),
  { ssr: false, loading: LoadingStage }
);
const DateAndDailyGame = dynamic(
  () => import("./date-and-daily-game").then((m) => m.DateAndDailyGame),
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
    case "tic-tac-toe":
      return <TicTacToeGame />;
    case "connect-four":
      return <ConnectFourGame />;
    case "rock-paper-scissors":
      return <RpsGame />;
    case "reaction-speed":
      return <ReactionSpeedGame />;
    case "number-guess-battle":
      return <NumberGuessGame />;
    case "draw-and-guess":
      return <DrawAndGuessGame />;
    case "complete-my-sentence":
      return <CreativePromptsGame variant="complete-my-sentence" />;
    case "emoji-love-story":
      return <CreativePromptsGame variant="emoji-love-story" />;
    case "guess-the-movie":
      return <CreativePromptsGame variant="guess-the-movie" />;
    case "rapid-fire":
      return <CreativePromptsGame variant="rapid-fire" />;
    case "know-your-partner":
      return <PartnerSyncGame variant="know-your-partner" />;
    case "guess-my-answer":
      return <PartnerSyncGame variant="guess-my-answer" />;
    case "compatibility-challenge":
      return <PartnerSyncGame variant="compatibility-challenge" />;
    case "word-association":
      return <WordAssociationGame />;
    case "virtual-date-night":
      return <DateAndDailyGame variant="virtual-date-night" />;
    case "daily-couple-challenge":
      return <DateAndDailyGame variant="daily-couple-challenge" />;
    default:
      return null;
  }
}
