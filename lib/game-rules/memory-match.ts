export type MemoryDifficulty = "easy" | "medium" | "hard";

export interface MemoryCardTile {
  uid: string;
  pairId: string;
  emoji: string;
  imageUrl?: string;
  label: string;
  flipped: boolean;
  matched: boolean;
}

const DEFAULT_MEMORY_EMOJIS = [
  { pairId: "heart", emoji: "💛", label: "Golden Heart" },
  { pairId: "ramen", emoji: "🍜", label: "Ramen" },
  { pairId: "sakura", emoji: "🌸", label: "Sakura" },
  { pairId: "ring", emoji: "💍", label: "Ring" },
  { pairId: "plane", emoji: "✈️", label: "Flight" },
  { pairId: "moon", emoji: "🌙", label: "Moon" },
  { pairId: "camera", emoji: "📸", label: "Photo Booth" },
  { pairId: "matcha", emoji: "🍵", label: "Matcha" },
  { pairId: "hug", emoji: "🫂", label: "Warm Hug" },
  { pairId: "popcorn", emoji: "🍿", label: "Movie Night" },
] as const;

export function getPairCount(difficulty: MemoryDifficulty): number {
  if (difficulty === "easy") return 6; // 4x3
  if (difficulty === "medium") return 8; // 4x4
  return 10; // 5x4
}

export function buildMemoryDeck(
  difficulty: MemoryDifficulty,
  photoSources: Array<{ id: string; url: string; caption?: string }> = []
): MemoryCardTile[] {
  const needed = getPairCount(difficulty);
  const usePhotos = photoSources.length >= needed;

  const basePairs = usePhotos
    ? photoSources.slice(0, needed).map((p, idx) => ({
        pairId: `photo-${p.id}`,
        emoji: "📸",
        imageUrl: p.url,
        label: p.caption || `Memory ${idx + 1}`,
      }))
    : DEFAULT_MEMORY_EMOJIS.slice(0, needed).map((item) => ({
        pairId: item.pairId,
        emoji: item.emoji,
        imageUrl: undefined,
        label: item.label,
      }));

  const doubled: MemoryCardTile[] = [];
  for (const pair of basePairs) {
    doubled.push(
      { ...pair, uid: `${pair.pairId}-a`, flipped: false, matched: false },
      { ...pair, uid: `${pair.pairId}-b`, flipped: false, matched: false }
    );
  }

  // Fisher-Yates shuffle
  for (let i = doubled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

export function isBoardComplete(deck: MemoryCardTile[]): boolean {
  return deck.length > 0 && deck.every((card) => card.matched);
}
