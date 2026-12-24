export type EmojiCategoryId = "love" | "movie" | "mood" | "food" | "cute";

export interface EmojiCategory {
  id: EmojiCategoryId;
  icon: string;
  labelEn: string;
  labelId: string;
  emojis: readonly string[];
}

export const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  {
    id: "love",
    icon: "💛",
    labelEn: "Love",
    labelId: "Cinta",
    emojis: [
      "💛", "❤️", "💖", "💗", "💓", "💞", "💕", "💘",
      "💝", "🧡", "💜", "🤍", "🥰", "😍", "😘", "😗",
      "🥹", "🫂", "💋", "🫶", "💍", "💌", "🌹", "🫶🏻",
      "💑", "👩‍❤️‍👨", "♾️", "✨",
    ],
  },
  {
    id: "movie",
    icon: "🍿",
    labelEn: "Movie Night",
    labelId: "Nonton",
    emojis: [
      "🍿", "🎬", "🎥", "📺", "🎧", "😂", "🤣", "😭",
      "😱", "🤯", "😴", "🥱", "🤭", "🫢", "😮", "😳",
      "👏", "🙌", "🔥", "💯", "⭐", "🌟", "🎞️", "🥤",
    ],
  },
  {
    id: "mood",
    icon: "😊",
    labelEn: "Mood",
    labelId: "Perasaan",
    emojis: [
      "😊", "😁", "😇", "😌", "😏", "🥺", "😢", "😔",
      "🤗", "🤭", "🤤", "🤩", "😎", "🥳", "😴", "🤒",
      "😤", "😡", "🙄", "🙃", "🫠", "🫡", "🙏", "🤞",
    ],
  },
  {
    id: "food",
    icon: "🍜",
    labelEn: "Japan & Food",
    labelId: "Jepang & Makan",
    emojis: [
      "🍜", "🍣", "🍱", "🍙", "🍡", "🍵", "🧋", "🍰",
      "🍓", "🍫", "🍦", "☕", "🍕", "🍔", "🍟", "🌮",
      "🇯🇵", "🇮🇩", "🇮🇳", "🌸", "🗻", "⛩️", "✈️", "🛫",
    ],
  },
  {
    id: "cute",
    icon: "🧸",
    labelEn: "Cute & Night",
    labelId: "Lucu & Malam",
    emojis: [
      "🧸", "🎀", "🐱", "🐶", "🐰", "🐼", "🦊", "🦋",
      "🌙", "⭐", "☁️", "🌈", "☀️", "🌻", "🌺", "💐",
      "🎁", "🎉", "🎊", "📸", "🎵", "🎶", "🕯️", "💫",
    ],
  },
] as const;

export const STICKER_BORDER_COLORS = [
  { id: "gold", label: "Gold", hex: "#d8a23f" },
  { id: "sakura", label: "Sakura", hex: "#f48fb1" },
  { id: "cream", label: "Cream", hex: "#fffaf2" },
  { id: "espresso", label: "Midnight", hex: "#2c2420" },
  { id: "mint", label: "Matcha", hex: "#6bbf8a" },
  { id: "lavender", label: "Lavender", hex: "#a78bfa" },
] as const;

export const STICKER_SHAPES = [
  { id: "circle", labelEn: "Circle", labelId: "Lingkaran" },
  { id: "heart", labelEn: "Heart", labelId: "Hati" },
  { id: "rounded", labelEn: "Rounded", labelId: "Kotak Bulat" },
  { id: "polaroid", labelEn: "Polaroid", labelId: "Polaroid" },
] as const;

export const BADGE_BG_PRESETS = [
  { id: "gold", label: "Gold", bg: "#fef3c7", text: "#5c3d08" },
  { id: "blush", label: "Blush", bg: "#fce7f3", text: "#701a45" },
  { id: "sakura", label: "Sakura", bg: "#ffe4e6", text: "#881337" },
  { id: "lavender", label: "Lavender", bg: "#ede9fe", text: "#4c1d95" },
  { id: "mint", label: "Matcha", bg: "#dcfce7", text: "#14532d" },
  { id: "night", label: "Night", bg: "#2c2420", text: "#fceabb" },
] as const;

export const MINI_STICKER_CORNERS = [
  "💛", "🎀", "✨", "🌸", "❤️", "🥹", "🍜", "🌙", "💍", "🫂", "🍿", "🔥",
] as const;

/**
 * Validates that a reaction emoji string is safe (either in our expanded allowlist
 * or a short single/couple Unicode emoji cluster with no HTML/script characters).
 */
export function isValidReactionEmoji(raw: string): boolean {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 16) return false;
  // Reject ASCII letters/digits/markup so reactions stay strictly emoji-like
  if (/[<>"'`;/\\a-zA-Z0-9]/.test(trimmed)) return false;
  return true;
}

/**
 * Formats a sticker token sent inside Watch Party live chat.
 */
export function encodeStickerMessage(stickerId: string): string {
  return `[sticker:${stickerId}]`;
}

export function decodeStickerMessage(text: string): string | null {
  const m = /^\[sticker:([0-9a-f-]{36})\]$/i.exec(text.trim());
  return m ? m[1] : null;
}
