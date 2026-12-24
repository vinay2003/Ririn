"use client";

import React from "react";
import { Check, Copy, Play, Wifi } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import type { EnginePlayer } from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function RoomLobby({
  roomCode,
  gameTitle,
  players,
  myKey,
  onToggleReady,
  onStart,
}: {
  roomCode: string;
  gameTitle: string;
  players: EnginePlayer[];
  myKey: "vinay" | "ririn";
  onToggleReady: () => void;
  onStart: () => void;
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const me = players.find((p) => p.key === myKey);
  const allOnline = players.every((p) => p.online);
  const allReady = players.every((p) => p.ready);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      toast.success(isId ? "Kode ruang disalin! 💛" : "Room code copied! 💛");
    } catch {
      toast.error(isId ? "Gagal menyalin kode." : "Could not copy code.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 py-4 text-center">
      <div className="space-y-1">
        <Badge variant={allOnline ? "online" : "waiting"}>
          <Wifi className="h-3 w-3" />
          {allOnline
            ? isId
              ? "Berdua Siap di Ruang"
              : "Both in Room"
            : isId
            ? "Menunggu Pasangan..."
            : "Waiting for Partner..."}
        </Badge>
        <h2 className="font-serif text-2xl font-bold text-foreground">
          {gameTitle}
        </h2>
      </div>

      {/* Shareable Room Code Card */}
      <button
        type="button"
        onClick={() => void handleCopyCode()}
        className="flex items-center gap-3 rounded-2xl border border-dashed border-amber-gold/60 bg-amber-gold/10 px-5 py-3 transition-colors hover:bg-amber-gold/20 cursor-pointer"
      >
        <span className="font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground">
          {roomCode}
        </span>
        <Copy className="h-4 w-4 text-amber-gold" />
      </button>

      {/* Player Pair */}
      <div className="grid w-full grid-cols-2 gap-3">
        {players.map((p) => (
          <div
            key={p.key}
            className={cn(
              "flex flex-col items-center gap-2 rounded-2xl border p-4 transition-all",
              p.ready
                ? "border-status-online/60 bg-status-online/10"
                : "border-border bg-paper-cream/70"
            )}
          >
            <div className="relative">
              {p.avatar ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={p.avatar}
                  alt={p.name}
                  className="h-14 w-14 rounded-full border-2 border-paper object-cover object-top"
                />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-card font-serif text-xl font-bold">
                  {p.name[0]}
                </span>
              )}
              <span
                className={cn(
                  "absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-paper",
                  p.online ? "bg-emerald-500" : "bg-stone-400"
                )}
              />
            </div>
            <p className="font-serif text-sm font-bold text-foreground">{p.name}</p>
            <span className="text-[11px] font-semibold text-muted-foreground">
              {p.ready
                ? isId
                  ? "Siap ✓"
                  : "Ready ✓"
                : p.online
                ? isId
                  ? "Belum siap"
                  : "Not ready"
                : isId
                ? "Offline"
                : "Offline"}
            </span>
          </div>
        ))}
      </div>

      <div className="flex w-full flex-col gap-2">
        <Button
          type="button"
          variant={me?.ready ? "outline" : "default"}
          onClick={onToggleReady}
          className="w-full"
        >
          <Check className="h-4 w-4" />
          {me?.ready
            ? isId
              ? "Batal Siap"
              : "Cancel Ready"
            : isId
            ? "Saya Siap!"
            : "I'm Ready!"}
        </Button>

        {allReady && (
          <Button type="button" onClick={onStart} className="w-full">
            <Play className="h-4 w-4 fill-current" />
            {isId ? "Mulai Game Sekarang" : "Start Game Now"}
          </Button>
        )}
      </div>
    </div>
  );
}
