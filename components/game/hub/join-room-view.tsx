"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { isValidRoomCode, normalizeRoomCode } from "@/lib/game-rules/room-code";
import { joinGameRoomAction } from "@/lib/actions/rooms";
import { PlaySubnav } from "./play-subnav";
import { Button } from "@/components/ui/button";

export function JoinRoomView() {
  const router = useRouter();
  const { lang } = useLanguage();
  const isId = lang === "id";

  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeRoomCode(code);
    if (!isValidRoomCode(normalized)) {
      toast.error(
        isId
          ? "Masukkan kode 6 huruf/angka yang valid ya."
          : "Please enter a valid 6-character code."
      );
      return;
    }

    setJoining(true);
    const res = await joinGameRoomAction(normalized);
    setJoining(false);

    if (res.error) {
      // Also allow entering ephemeral realtime lobby if DB 0017 isn't applied yet
      if (res.error.includes("0017")) {
        router.push(`/play/room/${normalized}`);
        return;
      }
      toast.error(res.error);
      return;
    }

    router.push(
      `/play/room/${res.code ?? normalized}${
        res.gameSlug ? `?game=${encodeURIComponent(res.gameSlug)}` : ""
      }`
    );
  };

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-xl space-y-5">
        <PlaySubnav />

        <div className="rounded-[2rem] border border-border bg-paper p-6 text-center paper-shadow sm:p-8 space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-amber-gold/50 bg-amber-gold/18">
            <KeyRound className="h-7 w-7 text-amber-gold" />
          </div>

          <div className="space-y-1">
            <h1 className="font-serif text-2xl font-bold text-foreground sm:text-3xl">
              {isId ? "Gabung ke Ruang Pasangan" : "Join Partner's Room"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isId
                ? "Masukkan kode ruang 6 karakter yang dibagikan pasanganmu."
                : "Enter the private 6-character code your partner shared."}
            </p>
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
              maxLength={6}
              placeholder="RV48K2"
              className="min-h-[56px] w-full rounded-2xl border-2 border-input bg-paper-cream text-center font-mono text-3xl font-extrabold uppercase tracking-[0.28em] text-foreground focus:border-amber-gold focus:outline-none"
            />
            <Button type="submit" size="lg" disabled={joining || code.length < 6} className="w-full">
              {joining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {isId ? "Masuk Lobby" : "Enter Waiting Lobby"}
            </Button>
          </form>

          <Link
            href="/play/rooms/new"
            className="inline-block text-xs font-semibold text-amber-gold hover:underline"
          >
            {isId ? "Atau buat ruang baru →" : "Or create a new room →"}
          </Link>
        </div>
      </div>
    </div>
  );
}
