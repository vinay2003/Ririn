"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Film, Play, RotateCcw, Smile, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  EMOJI_STORY_PROMPTS,
  MOVIE_CLUES,
  RAPID_FIRE_PROMPTS,
  SENTENCE_STARTERS,
} from "@/lib/game-data/wave2-packs";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import { EmojiStickerPicker } from "@/components/stickers/emoji-sticker-picker";
import {
  CountdownTimer,
  GameFrame,
  playGameSound,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Variant =
  | "complete-my-sentence"
  | "emoji-love-story"
  | "guess-the-movie"
  | "rapid-fire";

export function CreativePromptsGame({ variant }: { variant: Variant }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [idx, setIdx] = useState(0);
  const [text, setText] = useState("");
  const [savedQuote, setSavedQuote] = useState<string | null>(null);
  const [emojiSlots, setEmojiSlots] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [guessText, setGuessText] = useState("");
  const [clueStep, setClueStep] = useState(0);
  const [moviePicked, setMoviePicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [rapidRunning, setRapidRunning] = useState(false);
  const [rapidLeft, setRapidLeft] = useState(60);

  const room = useGameRoom({ channelKey: variant, currentPerson });

  useEffect(() => {
    if (variant !== "rapid-fire" || !rapidRunning) return;
    if (rapidLeft <= 0) {
      playGameSound("win", soundEnabled);
      void logGameSessionSummaryAction({
        gameSlug: "rapid-fire",
        summary: `Answered ${score / 10} rapid-fire questions in 60s`,
      });
      queueMicrotask(() => setRapidRunning(false));
      return;
    }
    const id = window.setTimeout(() => setRapidLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [rapidLeft, rapidRunning, score, soundEnabled, variant]);

  const meta =
    variant === "complete-my-sentence"
      ? {
          emoji: "✍️",
          title: isId ? "Lengkapi Kalimatku" : "Complete My Sentence",
          rules: isId
            ? "Lengkapi kalimat manis ini dari hati dan simpan sebagai kartu kenangan!"
            : "Finish each heartfelt sentence starter together to create a keepsake quote card!",
        }
      : variant === "emoji-love-story"
      ? {
          emoji: "📖",
          title: isId ? "Cerita Emoji Cinta" : "Emoji Love Story",
          rules: isId
            ? "Susun sampai 6 emoji dari picker kita untuk menggambarkan cerita rahasia!"
            : "Build a story with up to 6 emojis from our custom picker for your partner to guess!",
        }
      : variant === "guess-the-movie"
      ? {
          emoji: "🎬",
          title: isId ? "Tebak Film & Anime" : "Guess the Movie",
          rules: isId
            ? "Buka petunjuk bertahap (30 → 20 → 10 poin). Tebak judulnya sebelum habis!"
            : "Reveal up to 3 progressive clues (30 → 20 → 10 pts) and guess the movie or anime!",
        }
      : {
          emoji: "🔥",
          title: isId ? "Tanya Jawab Kilat" : "Rapid Fire Questions",
          rules: isId
            ? "Jawab sebanyak mungkin pertanyaan lewat suara/call selama 60 detik!"
            : "Hot seat! Answer aloud as many rapid prompts as you can before 60 seconds run out!",
        };

  return (
    <GameFrame
      title={meta.title}
      emoji={meta.emoji}
      subtitle={`${score} pts`}
      rules={meta.rules}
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
      {/* 1. COMPLETE MY SENTENCE */}
      {variant === "complete-my-sentence" && (() => {
        const item = SENTENCE_STARTERS[idx % SENTENCE_STARTERS.length];
        return (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4">
            <div className="rounded-3xl border border-amber-gold/45 bg-paper-cream/80 p-6 text-center space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-gold">
                {idx + 1} / {SENTENCE_STARTERS.length}
              </p>
              <p className="font-serif text-2xl font-bold text-foreground">
                {isId ? item.idText : item.en}
              </p>
              {savedQuote && (
                <p className="mt-3 rounded-2xl bg-card px-4 py-3 font-hand text-2xl text-foreground">
                  “{savedQuote}”
                </p>
              )}
            </div>

            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isId ? "Tulis lanjutannya..." : "Write your ending..."}
              className="w-full rounded-2xl border border-input bg-paper p-3.5 text-[16px] sm:text-sm"
            />
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setIdx((i) => i + 1);
                  setText("");
                  setSavedQuote(null);
                }}
              >
                {isId ? "Kalimat Lain" : "Next Starter"}
              </Button>
              <Button
                type="button"
                disabled={!text.trim()}
                onClick={() => {
                  const full = `${(isId ? item.idText : item.en).replace("...", "")} ${text.trim()}`;
                  setSavedQuote(full);
                  setScore((s) => s + 15);
                  playGameSound("done", soundEnabled);
                  void logGameSessionSummaryAction({
                    gameSlug: variant,
                    summary: full.slice(0, 260),
                  });
                  toast.success(isId ? "Kartu kutipan tersimpan! 💛" : "Quote card saved! 💛");
                }}
              >
                <Check className="h-4 w-4" />
                {isId ? "Ungkap & Simpan" : "Reveal & Save"}
              </Button>
            </div>
          </div>
        );
      })()}

      {/* 2. EMOJI LOVE STORY */}
      {variant === "emoji-love-story" && (() => {
        const story = EMOJI_STORY_PROMPTS[idx % EMOJI_STORY_PROMPTS.length];
        return (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4">
            <div className="rounded-3xl border border-amber-gold/45 bg-paper-cream/80 p-5 text-center space-y-2">
              <p className="text-xs font-semibold text-amber-gold">
                {isId ? "Petunjuk:" : "Prompt:"} {isId ? story.hintId : story.hintEn}
              </p>
              <p className="font-serif text-lg font-bold text-foreground">
                {isId ? story.answerId : story.answerEn}
              </p>
              <div className="flex min-h-[56px] flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-paper p-3 text-3xl">
                {emojiSlots.length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    {isId ? "Pilih 4–6 emoji di bawah" : "Pick 4–6 emojis below"}
                  </span>
                ) : (
                  emojiSlots.map((em, i) => <span key={i}>{em}</span>)
                )}
              </div>
            </div>

            <div className="relative flex flex-wrap justify-center gap-2">
              {pickerOpen && (
                <div className="absolute bottom-full z-40 mb-2">
                  <EmojiStickerPicker
                    showStickers={false}
                    onClose={() => setPickerOpen(false)}
                    onPickEmoji={(em) =>
                      setEmojiSlots((prev) => (prev.length < 6 ? [...prev, em] : prev))
                    }
                  />
                </div>
              )}
              <Button type="button" onClick={() => setPickerOpen((o) => !o)}>
                <Smile className="h-4 w-4" />
                {isId ? "Pilih Emoji" : "Add Emoji"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEmojiSlots((prev) => prev.slice(0, -1))}
                disabled={emojiSlots.length === 0}
              >
                {isId ? "Hapus 1" : "Undo"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIdx((i) => i + 1);
                  setEmojiSlots([]);
                  setGuessText("");
                }}
              >
                {isId ? "Cerita Baru" : "Next Story"}
              </Button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!guessText.trim()) return;
                setScore((s) => s + 20);
                setGuessText("");
                playGameSound("done", soundEnabled);
                toast.success(isId ? "Tebakan terkirim! 💛" : "Story guess shared! 💛");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={guessText}
                onChange={(e) => setGuessText(e.target.value)}
                placeholder={isId ? "Tebakan cerita pasangan..." : "Type guess here..."}
                className="min-h-[42px] flex-1 rounded-full border border-input bg-paper px-4 text-[16px] sm:text-sm"
              />
              <Button type="submit">{isId ? "Kirim" : "Send"}</Button>
            </form>
          </div>
        );
      })()}

      {/* 3. GUESS THE MOVIE */}
      {variant === "guess-the-movie" && (() => {
        const movie = MOVIE_CLUES[idx % MOVIE_CLUES.length];
        const pts = clueStep === 0 ? 30 : clueStep === 1 ? 20 : 10;
        return (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4">
            <div className="rounded-3xl border border-amber-gold/45 bg-paper-cream/80 p-5 space-y-2.5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-gold">
                {pts} pts · {idx + 1}/{MOVIE_CLUES.length}
              </p>
              {movie.clues.slice(0, clueStep + 1).map((c, i) => (
                <p
                  key={i}
                  className={cn(
                    i === 0 ? "text-3xl" : "text-sm font-medium text-foreground"
                  )}
                >
                  {c}
                </p>
              ))}
              {clueStep < 2 && moviePicked === null && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setClueStep((s) => Math.min(2, s + 1))}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isId ? "Buka Petunjuk Berikutnya" : "Reveal Next Clue"}
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {movie.options.map((opt, i) => {
                const isCorrect = i === movie.correctIndex;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={moviePicked !== null}
                    onClick={() => {
                      setMoviePicked(i);
                      if (isCorrect) {
                        setScore((s) => s + pts);
                        playGameSound("done", soundEnabled);
                        void logGameSessionSummaryAction({
                          gameSlug: variant,
                          summary: `Guessed movie: ${movie.title}`,
                        });
                      } else {
                        playGameSound("error", soundEnabled);
                      }
                    }}
                    className={cn(
                      "min-h-[54px] rounded-2xl border-2 px-3 py-2 text-xs font-bold transition-all cursor-pointer sm:text-sm",
                      moviePicked === null
                        ? "border-border bg-paper hover:border-amber-gold"
                        : isCorrect
                        ? "border-emerald-500 bg-emerald-500/15"
                        : moviePicked === i
                        ? "border-rose-500 bg-rose-500/15"
                        : "opacity-55 border-border"
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/dates">
                  <Film className="h-3.5 w-3.5" />
                  Watchlist
                </Link>
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setIdx((i) => i + 1);
                  setClueStep(0);
                  setMoviePicked(null);
                }}
              >
                {isId ? "Film Berikutnya →" : "Next Movie →"}
              </Button>
            </div>
          </div>
        );
      })()}

      {/* 4. RAPID FIRE 60s */}
      {variant === "rapid-fire" && (() => {
        const q = RAPID_FIRE_PROMPTS[idx % RAPID_FIRE_PROMPTS.length];
        return (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 text-center">
            <CountdownTimer
              secondsLeft={rapidLeft}
              totalSeconds={60}
              className="w-full"
            />
            <div className="w-full rounded-3xl border border-amber-gold/45 bg-paper-cream/80 p-8">
              <p className="font-serif text-2xl font-bold text-foreground sm:text-3xl">
                {isId ? q.idText : q.en}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              {!rapidRunning ? (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    setRapidLeft(60);
                    setScore(0);
                    setRapidRunning(true);
                  }}
                >
                  <Play className="h-4 w-4 fill-current" />
                  {isId ? "Mulai 60 Detik!" : "Start 60s Hot Seat!"}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    setScore((s) => s + 10);
                    setIdx((i) => i + 1);
                    playGameSound("pop", soundEnabled);
                  }}
                >
                  {isId ? "Lanjut (+10) →" : "Next (+10) →"}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRapidRunning(false);
                  setRapidLeft(60);
                  setScore(0);
                  setIdx(0);
                }}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        );
      })()}
    </GameFrame>
  );
}
