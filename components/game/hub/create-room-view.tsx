"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { GAME_CATALOG } from "@/lib/game-catalog";
import { createGameRoomAction } from "@/lib/actions/rooms";
import { PlaySubnav } from "./play-subnav";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CreateRoomView() {
  const router = useRouter();
  const { lang } = useLanguage();
  const isId = lang === "id";

  const playableGames = GAME_CATALOG.filter((g) => g.status === "playable");
  const [selectedSlug, setSelectedSlug] = useState(
    playableGames[0]?.slug ?? "truth-or-dare"
  );
  const [mode, setMode] = useState<"online" | "local">("online");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    setCreating(true);
    const res = await createGameRoomAction({
      gameSlug: selectedSlug,
      mode,
    });
    setCreating(false);

    if (res.error || !res.code) {
      toast.error(res.error ?? (isId ? "Gagal membuat ruang." : "Could not create room."));
      return;
    }

    router.push(`/play/room/${res.code}?game=${encodeURIComponent(selectedSlug)}`);
  };

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-4xl space-y-5">
        <PlaySubnav />

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl font-bold text-foreground sm:text-3xl">
              {isId ? "Buat Ruang Main Berdua 🎮" : "Create a Couple Room 🎮"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {isId
                ? "Pilih game, buat kode unik 6 huruf, lalu undang pasanganmu masuk lobby!"
                : "Pick any game, get a private 6-character code, and invite your partner into the lobby!"}
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/play/rooms/join">
              <KeyRound className="h-4 w-4" />
              {isId ? "Gabung Kode" : "Join with Code"}
            </Link>
          </Button>
        </div>

        {/* Mode Toggle */}
        <div className="inline-flex rounded-full border border-border bg-paper-cream p-1">
          {(["online", "local"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer",
                mode === m
                  ? "bg-ink-fixed text-cream-fixed"
                  : "text-muted-foreground"
              )}
            >
              {m === "online"
                ? isId
                  ? "Live Online"
                  : "Live Online"
                : isId
                ? "1 HP Berdua"
                : "Pass & Play"}
            </button>
          ))}
        </div>

        {/* Game Picker Grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {playableGames.map((g) => (
            <button
              key={g.slug}
              type="button"
              onClick={() => setSelectedSlug(g.slug)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-all cursor-pointer",
                selectedSlug === g.slug
                  ? "border-amber-gold bg-amber-gold/18 ring-2 ring-amber-gold/30"
                  : "border-border bg-card/85 hover:border-amber-gold/50"
              )}
            >
              <span className="text-3xl">{g.emoji}</span>
              <span className="line-clamp-2 text-xs font-semibold text-foreground">
                {isId ? g.titleId : g.titleEn}
              </span>
            </button>
          ))}
        </div>

        <Button
          type="button"
          size="lg"
          disabled={creating}
          onClick={() => void handleCreate()}
          className="w-full sm:w-auto"
        >
          {creating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {isId ? "Buat Ruang & Kode Unik" : "Create Room & Get Code"}
        </Button>
      </div>
    </div>
  );
}
