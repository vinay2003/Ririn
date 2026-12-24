"use client";

import React, { useState } from "react";
import { Palette, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import {
  PAPER_TONE_PRESETS,
  useTheme,
  type PaperTone,
} from "@/components/theme-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const QUICK_ACCENTS = [
  "#c88f2e", // Amber Gold
  "#c96f7b", // Rose Blush
  "#d97757", // Sunset Peach
  "#5e8268", // Sage Linen
  "#4c8492", // Beach Ocean
  "#7e649c", // Lavender Dusk
  "#b85d88", // Berry Soft
  "#6e7f99", // Twilight Blue
];

export function ThemeCreatorModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { lang, dict } = useLanguage();
  const {
    mode,
    customThemes,
    createCustomTheme,
    deleteCustomTheme,
    setPalette,
  } = useTheme();

  const [name, setName] = useState("");
  const [accent, setAccent] = useState("#d97757");
  const [paperTone, setPaperTone] = useState<PaperTone>("ivory");

  const tonePreview =
    mode === "dark"
      ? PAPER_TONE_PRESETS[paperTone].dark
      : PAPER_TONE_PRESETS[paperTone].light;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createCustomTheme({ name: name.trim(), accent, paperTone });
    toast.success(dict.theme.createdToast);
    setName("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="inline-flex items-center gap-2">
            <Palette className="h-5 w-5 text-amber-gold" />
            {dict.theme.creatorTitle}
          </DialogTitle>
          <DialogDescription>{dict.theme.creatorSubtitle}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="space-y-4">
          {/* Live Diary Preview */}
          <div
            className="rounded-2xl border p-4 transition-colors"
            style={{
              backgroundColor: tonePreview.paper,
              borderColor: tonePreview.border,
              color: mode === "dark" ? "#f4ebde" : "#2b221d",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[10px] font-semibold uppercase tracking-[0.2em]"
                style={{ color: accent }}
              >
                {name.trim() || dict.theme.previewLabel}
              </span>
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: accent }}
              />
            </div>
            <p className="mt-1.5 font-serif text-lg font-semibold">
              Untuk Ririn 💛
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs opacity-70">
                {mode === "dark" ? "Candlelit Dark" : "Daylight Paper"}
              </span>
              <span
                className="rounded-full px-3 py-1 text-[11px] font-semibold text-white"
                style={{ backgroundColor: accent }}
              >
                {dict.theme.previewButton}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="custom-theme-name">{dict.theme.nameLabel}</Label>
            <Input
              id="custom-theme-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={dict.theme.namePlaceholder}
              maxLength={28}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>{dict.theme.accentLabel}</Label>
            <div className="flex flex-wrap items-center gap-2">
              {QUICK_ACCENTS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccent(hex)}
                  aria-label={hex}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-transform cursor-pointer",
                    accent.toLowerCase() === hex.toLowerCase()
                      ? "scale-110 border-foreground"
                      : "border-transparent hover:scale-105"
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                aria-label={dict.theme.pickColor}
                className="h-7 w-9 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{dict.theme.paperLabel}</Label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PAPER_TONE_PRESETS) as PaperTone[]).map((tone) => {
                const info = PAPER_TONE_PRESETS[tone];
                const sample = mode === "dark" ? info.dark : info.light;
                const active = paperTone === tone;
                return (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setPaperTone(tone)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-amber-gold bg-card text-foreground"
                        : "border-border bg-paper text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border"
                      style={{
                        backgroundColor: sample.paper,
                        borderColor: sample.border,
                      }}
                    />
                    <span className="truncate">
                      {lang === "id" ? info.labelId : info.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved custom themes list with delete option */}
          {customThemes.length > 0 && (
            <div className="space-y-1.5 border-t border-border/75 pt-3">
              <p className="text-[11px] font-semibold text-muted-foreground">
                {dict.theme.savedList}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {customThemes.map((ct) => (
                  <div
                    key={ct.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper-cream pl-2 pr-1 py-1 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setPalette(ct.id)}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: ct.accent }}
                      />
                      <span>{ct.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustomTheme(ct.id)}
                      aria-label={dict.common.delete}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {dict.common.cancel}
            </Button>
            <Button type="submit">{dict.theme.saveButton}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
