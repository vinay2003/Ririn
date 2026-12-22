"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { searchMemoriesAction, type SearchHit } from "@/lib/actions/search";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const KIND_LABELS: Record<SearchHit["kind"], { id: string; en: string; emoji: string }> = {
  diary: { id: "Diary", en: "Diary", emoji: "📝" },
  moment: { id: "Cerita", en: "Story", emoji: "📖" },
  japan: { id: "Japan & Food", en: "Japan & Food", emoji: "🌸" },
  watch: { id: "Watchlist", en: "Watchlist", emoji: "🍿" },
  treat: { id: "Kejutan", en: "Surprise", emoji: "🎁" },
  reminder: { id: "Pengingat", en: "Reminder", emoji: "🔔" },
  coupon: { id: "Kupon", en: "Coupon", emoji: "🎟️" },
};

export function GlobalSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { lang } = useLanguage();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setLoading(true);
      void searchMemoriesAction(trimmed)
        .then((res) => {
          setHits(res.hits);
        })
        .finally(() => setLoading(false));
    }, 240);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [open, query]);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setQuery("");
      setHits([]);
    }
    onOpenChange(next);
  };

  const handleSelect = (href: string) => {
    handleOpenChange(false);
    router.push(href);
  };

  const visibleHits = query.trim() ? hits : [];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-lg overflow-hidden p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>
            {lang === "id" ? "Cari Kenangan" : "Search Memories"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-amber-gold" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === "id"
                ? "Cari diary, cerita, ramen, film, pengingat..."
                : "Search diary, story, ramen, movies, reminders..."
            }
            className="flex-1 bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        <div className="max-h-[55dvh] overflow-y-auto p-2">
          {!query.trim() ? (
            <p className="px-3 py-8 text-center text-xs text-muted-foreground">
              {lang === "id"
                ? "Ketik kata kunci untuk mencari seluruh kenangan kita 💛"
                : "Type anything to search across all our memories 💛"}
            </p>
          ) : visibleHits.length === 0 && !loading ? (
            <p className="px-3 py-8 text-center text-xs text-muted-foreground">
              {lang === "id"
                ? "Belum ketemu — coba kata kunci lain ya, sayang."
                : "Nothing found — try another word, sayang."}
            </p>
          ) : (
            <div className="space-y-1">
              {visibleHits.map((hit) => {
                const meta = KIND_LABELS[hit.kind];
                return (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => handleSelect(hit.href)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-paper-cream cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {hit.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {hit.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-gold/15 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                      {meta.emoji} {lang === "id" ? meta.id : meta.en}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
