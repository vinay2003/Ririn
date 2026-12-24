import { describe, expect, it } from "vitest";
import { computeStatsDashboard, parseGameSlugFromPrompt } from "@/lib/game-stats";
import type { GameHistoryRow } from "@/lib/types";

describe("game-stats aggregator", () => {
  it("parses slugs cleanly and defaults legacy rows to truth-or-dare", () => {
    expect(parseGameSlugFromPrompt("[tic-tac-toe] Winner: vinay")).toBe("tic-tac-toe");
    expect(parseGameSlugFromPrompt("Old Truth prompt")).toBe("truth-or-dare");
  });

  it("handles empty history with zero fake data", () => {
    const stats = computeStatsDashboard([], "all");
    expect(stats.totalRounds).toBe(0);
    expect(stats.completionRate).toBe(0);
    expect(stats.overTime).toEqual([]);
    expect(stats.mostPlayed).toEqual([]);
    expect(stats.favoriteCategory).toBeNull();
  });

  it("aggregates real rows accurately", () => {
    const rows: GameHistoryRow[] = [
      {
        id: "1",
        kind: "truth",
        level: "sweet",
        prompt_text: "[connect-four] Winner: vinay",
        player_key: "vinay",
        outcome: "done",
        note: "",
        created_at: "2026-12-23T12:00:00Z",
      },
      {
        id: "2",
        kind: "dare",
        level: "sweet",
        prompt_text: "Cute dare",
        player_key: "ririn",
        outcome: "done",
        note: "",
        created_at: "2026-12-24T04:00:00Z",
      },
    ];
    const stats = computeStatsDashboard(rows, "all");
    expect(stats.totalRounds).toBe(2);
    expect(stats.completionRate).toBe(100);
    expect(stats.longestStreak).toBe(2);
    expect(stats.categoryDist.length).toBe(2);
    expect(stats.achievements.find((a) => a.key === "first_match")?.unlocked).toBe(true);
  });
});
