import { GAME_CATALOG, type GameCategorySlug } from "@/lib/game-catalog";
import type { GameHistoryRow } from "@/lib/types";

export interface TimePoint {
  date: string;
  label: string;
  count: number;
  cumulative: number;
}

export interface NamedCount {
  name: string;
  value: number;
  color?: string;
}

export interface PlayerComparePoint {
  name: string;
  done: number;
  skipped: number;
}

export interface WeekdayPoint {
  day: string;
  count: number;
}

export interface ComputedAchievement {
  key: string;
  icon: string;
  titleEn: string;
  titleId: string;
  current: number;
  target: number;
  unlocked: boolean;
}

export interface StatsDashboardData {
  totalRounds: number;
  completedRounds: number;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  favoriteCategory: GameCategorySlug | null;
  overTime: TimePoint[];
  mostPlayed: NamedCount[];
  weekdayActivity: WeekdayPoint[];
  playerCompare: PlayerComparePoint[];
  categoryDist: NamedCount[];
  kindDist: NamedCount[];
  achievements: ComputedAchievement[];
  recentMatches: Array<{
    id: string;
    gameSlug: string;
    gameTitle: string;
    playerKey: "vinay" | "ririn";
    outcome: "done" | "skipped";
    promptText: string;
    createdAt: string;
  }>;
}

const CAT_COLORS: Record<GameCategorySlug, string> = {
  romantic: "#c26d7a",
  fun: "#c88f2e",
  competitive: "#635699",
  date_night: "#4d7d60",
};

const CAT_LABELS: Record<GameCategorySlug, string> = {
  romantic: "Romantic",
  fun: "Fun",
  competitive: "Competitive",
  date_night: "Date Night",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function parseGameSlugFromPrompt(promptText: string): string {
  const m = /^\[([a-z0-9-]+)\]\s*/.exec(promptText.trim());
  return m ? m[1] : "truth-or-dare";
}

function toIsoDay(iso: string): string {
  return iso.slice(0, 10);
}

function computeStreaks(daysSortedAsc: string[]): {
  current: number;
  longest: number;
} {
  if (daysSortedAsc.length === 0) return { current: 0, longest: 0 };
  const unique = Array.from(new Set(daysSortedAsc)).sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i += 1) {
    const prevMs = Date.parse(`${unique[i - 1]}T00:00:00Z`);
    const curMs = Date.parse(`${unique[i]}T00:00:00Z`);
    if (Math.round((curMs - prevMs) / 86_400_000) === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const todayMs = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const lastMs = Date.parse(`${unique[unique.length - 1]}T00:00:00Z`);
  const gapDays = Math.round((todayMs - lastMs) / 86_400_000);
  const current = gapDays <= 1 ? run : 0;
  return { current, longest };
}

export function computeStatsDashboard(
  allRows: GameHistoryRow[],
  rangeDays: number | "all"
): StatsDashboardData {
  const nowMs = Date.now();
  const rows =
    rangeDays === "all"
      ? allRows
      : allRows.filter((r) => {
          const ts = Date.parse(r.created_at);
          return Number.isFinite(ts) && ts >= nowMs - rangeDays * 86_400_000;
        });

  const totalRounds = rows.length;
  const completedRounds = rows.filter((r) => r.outcome === "done").length;
  const completionRate =
    totalRounds > 0 ? Math.round((completedRounds / totalRounds) * 100) : 0;

  const byDay = new Map<string, number>();
  const byGame = new Map<string, number>();
  const byWeekday = Array(7).fill(0) as number[];
  const byCategory = new Map<GameCategorySlug, number>();
  const playerStats = {
    vinay: { done: 0, skipped: 0 },
    ririn: { done: 0, skipped: 0 },
  };
  let truthCount = 0;
  let dareCount = 0;
  let playedAfter22 = false;
  const exploredCategories = new Set<GameCategorySlug>();

  for (const r of rows) {
    const day = toIsoDay(r.created_at);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);

    const slug = parseGameSlugFromPrompt(r.prompt_text);
    byGame.set(slug, (byGame.get(slug) ?? 0) + 1);

    const dt = new Date(r.created_at);
    if (!Number.isNaN(dt.getTime())) {
      byWeekday[dt.getUTCDay()] += 1;
      if (dt.getUTCHours() >= 15 || dt.getUTCHours() < 1) playedAfter22 = true;
    }

    const cat =
      GAME_CATALOG.find((g) => g.slug === slug)?.category ?? "romantic";
    byCategory.set(cat, (byCategory.get(cat) ?? 0) + 1);
    exploredCategories.add(cat);

    if (r.outcome === "done") playerStats[r.player_key].done += 1;
    else playerStats[r.player_key].skipped += 1;

    if (r.kind === "dare") dareCount += 1;
    else truthCount += 1;
  }

  // Over-time + cumulative area trend
  const sortedDays = Array.from(byDay.keys()).sort();
  let running = 0;
  const overTime: TimePoint[] = sortedDays.map((date) => {
    const count = byDay.get(date) ?? 0;
    running += count;
    return {
      date,
      label: date.slice(5), // MM-DD
      count,
      cumulative: running,
    };
  });

  // Streaks computed across ALL history rows (not truncated by 7D view)
  const { current: currentStreak, longest: longestStreak } = computeStreaks(
    allRows.map((r) => toIsoDay(r.created_at))
  );

  // Top 8 games
  const mostPlayed: NamedCount[] = Array.from(byGame.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([slug, value]) => ({
      name:
        GAME_CATALOG.find((g) => g.slug === slug)?.titleEn ??
        slug.replace(/-/g, " "),
      value,
    }));

  const categoryDist: NamedCount[] = (
    ["romantic", "fun", "competitive", "date_night"] as const
  )
    .map((cat) => ({
      name: CAT_LABELS[cat],
      value: byCategory.get(cat) ?? 0,
      color: CAT_COLORS[cat],
    }))
    .filter((c) => c.value > 0);

  const favoriteCategory =
    categoryDist.length > 0
      ? (["romantic", "fun", "competitive", "date_night"] as const).reduce(
          (best, cur) =>
            (byCategory.get(cur) ?? 0) > (byCategory.get(best) ?? 0)
              ? cur
              : best,
          "romantic"
        )
      : null;

  const weekdayActivity: WeekdayPoint[] = WEEKDAYS.map((day, idx) => ({
    day,
    count: byWeekday[idx],
  }));

  const playerCompare: PlayerComparePoint[] = [
    { name: "Vinay", ...playerStats.vinay },
    { name: "Ririn", ...playerStats.ririn },
  ];

  const kindDist: NamedCount[] = [
    { name: "Truth", value: truthCount, color: "#c88f2e" },
    { name: "Dare", value: dareCount, color: "#c26d7a" },
  ].filter((k) => k.value > 0);

  const allCompleted = allRows.filter((r) => r.outcome === "done").length;
  const achievements: ComputedAchievement[] = [
    {
      key: "first_match",
      icon: "🎮",
      titleEn: "First Game Night",
      titleId: "Malam Game Pertama",
      current: Math.min(1, allCompleted),
      target: 1,
      unlocked: allCompleted >= 1,
    },
    {
      key: "ten_rounds",
      icon: "🏅",
      titleEn: "Playful Duo (10 Rounds)",
      titleId: "Duo Seru (10 Ronde)",
      current: Math.min(10, allCompleted),
      target: 10,
      unlocked: allCompleted >= 10,
    },
    {
      key: "streak_3",
      icon: "🔥",
      titleEn: "3-Day Spark Streak",
      titleId: "Api Streak 3 Hari",
      current: Math.min(3, longestStreak),
      target: 3,
      unlocked: longestStreak >= 3,
    },
    {
      key: "all_cats",
      icon: "🧭",
      titleEn: "All 4 Categories",
      titleId: "Jelajah 4 Kategori",
      current: exploredCategories.size,
      target: 4,
      unlocked: exploredCategories.size >= 4,
    },
    {
      key: "night_owl",
      icon: "🌙",
      titleEn: "Late Night Date",
      titleId: "Kencan Malam",
      current: playedAfter22 ? 1 : 0,
      target: 1,
      unlocked: playedAfter22,
    },
  ];

  const recentMatches = rows.slice(0, 12).map((r) => {
    const slug = parseGameSlugFromPrompt(r.prompt_text);
    return {
      id: r.id,
      gameSlug: slug,
      gameTitle:
        GAME_CATALOG.find((g) => g.slug === slug)?.titleEn ?? slug,
      playerKey: r.player_key,
      outcome: r.outcome,
      promptText: r.prompt_text.replace(/^\[[a-z0-9-]+\]\s*/, ""),
      createdAt: r.created_at,
    };
  });

  return {
    totalRounds,
    completedRounds,
    completionRate,
    currentStreak,
    longestStreak,
    favoriteCategory,
    overTime,
    mostPlayed,
    weekdayActivity,
    playerCompare,
    categoryDist,
    kindDist,
    achievements,
    recentMatches,
  };
}
