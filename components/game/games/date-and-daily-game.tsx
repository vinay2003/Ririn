"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  DAILY_CHALLENGES_POOL,
  DATE_NIGHT_THEMES,
} from "@/lib/game-data/wave2-packs";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import {
  GameFrame,
  playGameSound,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export function DateAndDailyGame({
  variant,
}: {
  variant: "virtual-date-night" | "daily-couple-challenge";
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [selectedTheme, setSelectedTheme] = useState(DATE_NIGHT_THEMES[0]);
  const [dateStep, setDateStep] = useState(0);
  const [dailyDone, setDailyDone] = useState(false);
  const [note, setNote] = useState("");

  const room = useGameRoom({ channelKey: variant, currentPerson });

  // Deterministic daily index from UTC date
  const todayUtc = new Date().toISOString().slice(0, 10);
  const dayNum = Math.floor(Date.parse(`${todayUtc}T00:00:00Z`) / 86_400_000);
  const todayChallenge = DAILY_CHALLENGES_POOL[dayNum % DAILY_CHALLENGES_POOL.length];

  if (variant === "daily-couple-challenge") {
    return (
      <GameFrame
        title={isId ? "Tantangan Harian Berdua" : "Daily Couple Challenge"}
        emoji="📅"
        subtitle={todayUtc}
        rules={
          isId
            ? "Satu tantangan kecil manis setiap hari untuk menjaga kehangatan & streak kalian!"
            : "One fresh bite-sized ritual every day to keep your connection glowing!"
        }
        partnerOnline={room.partnerOnline}
        partnerName={partnerName}
        soundEnabled={soundEnabled}
        onToggleSound={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          writeSoundPref(next);
        }}
        reactions={room.reactions}
        onSendReaction={room.sendReaction}
      >
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 text-center">
          <div className="rounded-3xl border border-amber-gold/50 bg-gradient-to-br from-paper-cream via-paper to-card p-6 space-y-3 shadow-sm sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-gold/20 px-3 py-1 text-xs font-bold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-amber-gold" />
              {todayUtc}
            </span>
            <p className="font-serif text-2xl font-bold leading-relaxed text-foreground">
              {isId ? todayChallenge.idText : todayChallenge.en}
            </p>
          </div>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isId
                ? "Tulis catatan singkat atau kenangan hari ini (opsional)..."
                : "Leave a short reflection or note (optional)..."
            }
            className="w-full rounded-2xl border border-input bg-paper p-3 text-[16px] sm:text-sm"
          />

          <Button
            type="button"
            size="lg"
            disabled={dailyDone}
            onClick={() => {
              setDailyDone(true);
              playGameSound("win", soundEnabled);
              void logGameSessionSummaryAction({
                gameSlug: "daily-couple-challenge",
                summary: `Daily ${todayUtc}: ${todayChallenge.en.slice(0, 120)}`,
                note: note.trim(),
              });
              toast.success(isId ? "Tantangan hari ini selesai! 💛" : "Today's challenge completed! 💛");
            }}
          >
            <Check className="h-4 w-4" />
            {dailyDone
              ? isId
                ? "Selesai Hari Ini ✓"
                : "Completed Today ✓"
              : isId
              ? "Tandai Selesai!"
              : "Mark Completed!"}
          </Button>
        </div>
      </GameFrame>
    );
  }

  const steps = [
    {
      title: isId ? "1. Pilih Tema Malam" : "1. Choose Tonight's Vibe",
      desc: isId
        ? "Pilih suasana kencan virtual yang kalian inginkan malam ini."
        : "Pick the cozy theme for your virtual date night together.",
    },
    {
      title: isId ? "2. Warmup Seru" : "2. Quick Warmup",
      desc: isId
        ? "Main 3 menit 'Ini atau Itu' atau 'Lebih Pilih Mana?' buat mulai tawa!"
        : "Warm up with 3 minutes of 'This or That' or 'Would You Rather?'!",
    },
    {
      title: isId ? "3. Aktivitas Utama" : "3. Main Date Activity",
      desc: isId ? selectedTheme.vibeId : selectedTheme.vibeEn,
    },
    {
      title: isId ? "4. Catatan Selamat Malam" : "4. Goodnight Keepsake",
      desc: isId
        ? "Tutup malam dengan 1 kalimat manis yang tersimpan di Diary kita."
        : "End the night with one warm line saved safely inside our Diary!",
    },
  ];

  return (
    <GameFrame
      title={isId ? "Kencan Virtual Berdua" : "Virtual Date Night"}
      emoji="🕯️"
      subtitle={`${dateStep + 1} / ${steps.length}`}
      rules={
        isId
          ? "Panduan 4 tahap untuk malam kencan LDR yang hangat dan berkesan!"
          : "A guided 4-stage long-distance date session linking games, Watch Party & Diary!"
      }
      partnerOnline={room.partnerOnline}
      partnerName={partnerName}
      soundEnabled={soundEnabled}
      onToggleSound={() => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        writeSoundPref(next);
      }}
      reactions={room.reactions}
      onSendReaction={room.sendReaction}
    >
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-5">
        <Progress value={Math.round(((dateStep + 1) / steps.length) * 100)} />

        <div className="space-y-4">
          <div className="text-center">
            <h2 className="font-serif text-2xl font-bold text-foreground">
              {steps[dateStep].title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {steps[dateStep].desc}
            </p>
          </div>

          {dateStep === 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {DATE_NIGHT_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTheme(t)}
                  className={`rounded-3xl border-2 p-4 text-center transition-all cursor-pointer ${
                    selectedTheme.id === t.id
                      ? "border-amber-gold bg-amber-gold/15"
                      : "border-border bg-paper-cream/70"
                  }`}
                >
                  <span className="text-4xl">{t.emoji}</span>
                  <p className="mt-2 font-serif text-base font-bold">
                    {isId ? t.titleId : t.titleEn}
                  </p>
                </button>
              ))}
            </div>
          )}

          {dateStep === 1 && (
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button asChild variant="outline">
                <Link href="/play/this-or-that">⚡ This or That</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/play/would-you-rather">⚖️ Would You Rather?</Link>
              </Button>
            </div>
          )}

          {dateStep === 2 && (
            <div className="flex justify-center">
              <Button asChild size="lg">
                <Link href={selectedTheme.activityHref}>
                  {selectedTheme.emoji}{" "}
                  {isId ? selectedTheme.activityLabelId : selectedTheme.activityLabelEn}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          )}

          {dateStep === 3 && (
            <div className="space-y-3 text-center">
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  isId
                    ? "Tulis pesan selamat malam terbaikmu..."
                    : "Write one sweet goodnight line..."
                }
                className="w-full rounded-2xl border border-input bg-paper p-3 text-[16px] sm:text-sm"
              />
              <Button asChild variant="outline">
                <Link href="/diary">{isId ? "Buka Diary" : "Open Diary"}</Link>
              </Button>
            </div>
          )}
        </div>

        <div className="flex justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={dateStep === 0}
            onClick={() => setDateStep((s) => Math.max(0, s - 1))}
          >
            {isId ? "← Sebelumnya" : "← Back"}
          </Button>
          {dateStep < steps.length - 1 ? (
            <Button type="button" onClick={() => setDateStep((s) => s + 1)}>
              {isId ? "Lanjut →" : "Next Step →"}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                playGameSound("win", soundEnabled);
                void logGameSessionSummaryAction({
                  gameSlug: "virtual-date-night",
                  summary: `Completed ${selectedTheme.titleEn}`,
                  note: note.trim(),
                });
                toast.success(isId ? "Kencan virtual selesai! 💛" : "Virtual Date completed! 💛");
              }}
            >
              <Check className="h-4 w-4" />
              {isId ? "Selesai Malam Ini" : "Finish Date Night"}
            </Button>
          )}
        </div>
      </div>
    </GameFrame>
  );
}
