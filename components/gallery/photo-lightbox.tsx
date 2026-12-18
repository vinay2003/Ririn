"use client";

import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { SignedPhoto } from "@/lib/types";
import { useLanguage } from "@/lib/i18n/context";
import { formatFriendlyDate } from "@/lib/utils";

interface PhotoLightboxProps {
  photos: SignedPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export function PhotoLightbox({
  photos,
  activeIndex,
  onClose,
  onNavigate,
}: PhotoLightboxProps) {
  const { lang, dict } = useLanguage();
  const touchStartX = useRef<number | null>(null);

  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const activePhoto = isOpen ? photos[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && photos.length > 1) {
        onNavigate((activeIndex - 1 + photos.length) % photos.length);
      }
      if (e.key === "ArrowRight" && photos.length > 1) {
        onNavigate((activeIndex + 1) % photos.length);
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, activeIndex, photos.length, onClose, onNavigate]);

  if (!isOpen || !activePhoto || activeIndex === null) return null;

  const goPrev = () =>
    onNavigate((activeIndex - 1 + photos.length) % photos.length);
  const goNext = () => onNavigate((activeIndex + 1) % photos.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || photos.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 48) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activePhoto.caption || dict.gallery.noCaption}
      className="fixed inset-0 z-50 flex flex-col bg-espresso/95 text-ivory backdrop-blur-sm"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 pt-safe sm:px-6">
        <span className="text-xs font-medium text-ivory/75">
          {activeIndex + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={dict.common.close}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main image area */}
      <div className="relative flex flex-1 items-center justify-center px-4 pb-2 sm:px-14">
        {photos.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label={dict.gallery.lightboxPrev}
            className="hidden sm:inline-flex absolute left-4 h-12 w-12 items-center justify-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 cursor-pointer"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activePhoto.signedUrl}
          alt={activePhoto.caption || dict.gallery.noCaption}
          className="max-h-[70vh] max-w-full rounded-2xl object-contain shadow-2xl select-none"
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label={dict.gallery.lightboxNext}
            className="hidden sm:inline-flex absolute right-4 h-12 w-12 items-center justify-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 cursor-pointer"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Caption footer */}
      <div className="mx-auto w-full max-w-xl px-6 pb-8 pt-2 text-center pb-safe">
        {activePhoto.caption ? (
          <p className="font-serif text-lg leading-relaxed text-ivory">
            {activePhoto.caption}
          </p>
        ) : (
          <p className="text-sm italic text-ivory/60">{dict.gallery.noCaption}</p>
        )}
        <div className="mt-1.5 flex items-center justify-center gap-3 text-xs text-ivory/65">
          {activePhoto.taken_on && (
            <span>{formatFriendlyDate(activePhoto.taken_on, lang)}</span>
          )}
          {photos.length > 1 && (
            <span className="sm:hidden">· {dict.gallery.lightboxHint}</span>
          )}
        </div>
      </div>
    </div>
  );
}
