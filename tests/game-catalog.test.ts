import { describe, expect, it } from "vitest";
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  filterGameCatalog,
  getCategoryMeta,
} from "@/lib/game-catalog";

describe("GAME_CATALOG", () => {
  it("contains at least 24 games with unique slugs and valid categories", () => {
    expect(GAME_CATALOG.length).toBeGreaterThanOrEqual(24);
    const slugs = new Set(GAME_CATALOG.map((g) => g.slug));
    expect(slugs.size).toBe(GAME_CATALOG.length);
    for (const game of GAME_CATALOG) {
      expect(getCategoryMeta(game.category)).toBeDefined();
    }
  });

  it("exposes all 4 core categories", () => {
    expect(GAME_CATEGORIES.map((c) => c.slug)).toEqual([
      "romantic",
      "fun",
      "competitive",
      "date_night",
    ]);
  });

  it("marks Truth or Dare Dish as playable with a valid route", () => {
    const tod = GAME_CATALOG.find((g) => g.slug === "truth-or-dare");
    expect(tod?.status).toBe("playable");
    expect(tod?.href).toBe("/play/truth-or-dare");
  });
});

describe("filterGameCatalog", () => {
  it("filters by category, search query, mode, and status", () => {
    expect(filterGameCatalog({ category: "competitive" }).length).toBe(6);
    expect(filterGameCatalog({ status: "playable" }).map((g) => g.slug)).toEqual([
      "truth-or-dare",
    ]);
    expect(filterGameCatalog({ query: "ramen" }).length).toBe(0);
    expect(filterGameCatalog({ query: "memory" })[0]?.slug).toBe("memory-match");
    expect(filterGameCatalog({ mode: "solo" }).every((g) => g.supportsSolo)).toBe(
      true
    );
  });

  it("sorts shortest games first cleanly", () => {
    const sorted = filterGameCatalog({ sort: "shortest" });
    expect(sorted[0].avgMinutes).toBeLessThanOrEqual(sorted[sorted.length - 1].avgMinutes);
  });
});
