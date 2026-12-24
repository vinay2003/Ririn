"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Compass, Home, KeyRound, Trophy, User } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { GAME_CATALOG, GAME_CATEGORIES } from "@/lib/game-catalog";
import { cn } from "@/lib/utils";

export function PlaySubnav() {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const isId = lang === "id";

  const items = [
    {
      href: "/play",
      label: isId ? "Beranda Game" : "Games Hub",
      icon: Home,
      active: pathname === "/play",
    },
    {
      href: "/play/explore",
      label: `${isId ? "Jelajah" : "Explore"} (${GAME_CATALOG.length})`,
      icon: Compass,
      active: pathname.startsWith("/play/explore"),
    },
    {
      href: "/play/rooms/new",
      label: isId ? "Ruang" : "Rooms",
      icon: KeyRound,
      active: pathname.startsWith("/play/room"),
    },
    {
      href: "/play/stats",
      label: isId ? "Statistik" : "Stats",
      icon: BarChart3,
      active: pathname.startsWith("/play/stats"),
    },
    {
      href: "/play/achievements",
      label: isId ? "Lencana" : "Badges",
      icon: Trophy,
      active: pathname.startsWith("/play/achievements"),
    },
    {
      href: "/play/profile",
      label: isId ? "Profil" : "Profile",
      icon: User,
      active: pathname.startsWith("/play/profile"),
    },
    ...GAME_CATEGORIES.map((cat) => ({
      href: `/play/categories/${cat.slug}`,
      label: `${cat.emoji} ${isId ? cat.titleId : cat.titleEn}`,
      icon: null,
      active: pathname === `/play/categories/${cat.slug}`,
    })),
  ];

  return (
    <nav
      aria-label="Games navigation"
      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
              item.active
                ? "border-ink-fixed bg-ink-fixed text-cream-fixed shadow-sm"
                : "border-border bg-card/85 text-muted-foreground hover:border-amber-gold/60 hover:text-foreground"
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
