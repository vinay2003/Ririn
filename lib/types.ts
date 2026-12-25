export type Language = "id" | "en" | "tl";

export type MoodKey = "calm" | "happy" | "tired" | "missing" | "grateful" | "worried";

export type ComfortKey = "overthinking" | "tired_home" | "missing_me";

export type MilestoneKey =
  | "honest_opening"
  | "morning_vcall"
  | "simple_warmth"
  | "movie_date";

export interface DiaryEntry {
  id: string;
  title: string;
  body: string;
  mood: string;
  entry_date: string;
  language: string;
  created_at: string;
  created_by?: string | null;
  author_key?: "vinay" | "ririn" | null;
}

export interface PhotoReaction {
  id: string;
  photo_id: string;
  emoji: string;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface PhotoComment {
  id: string;
  photo_id: string;
  body: string;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface PhotoRow {
  id: string;
  entry_id: string | null;
  milestone_key: string | null;
  storage_path: string;
  caption: string;
  taken_on: string | null;
  created_at: string;
  created_by?: string | null;
  author_key?: "vinay" | "ririn" | null;
}

export interface SignedPhoto extends PhotoRow {
  signedUrl: string;
  thumbUrl?: string;
  reactions?: PhotoReaction[];
  comments?: PhotoComment[];
}

export const PHOTO_REACTION_EMOJIS = [
  "💛", "🥰", "🥹", "😍", "😭", "🤗",
  "❤️", "😘", "😂", "🫂", "💍", "🔥",
  "🍿", "🍜", "🌸", "✨", "🫶", "😴",
] as const;

export type StickerKind = "sticker" | "emoji";

export interface CustomStickerRow {
  id: string;
  kind: StickerKind;
  label: string;
  shortcode: string;
  emoji_char: string | null;
  storage_path: string | null;
  style_tag: string;
  bg_color: string;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface SignedCustomSticker extends CustomStickerRow {
  signedUrl: string;
}

export interface CalendarMemoryItem {
  id: string;
  type: "entry" | "photo" | "treat";
  date: string; // YYYY-MM-DD
  title: string;
  mood?: string;
  author_key: "vinay" | "ririn" | null;
  created_at: string;
}

export interface ActivityFeedItem {
  id: string;
  kind: "entry" | "photo" | "reaction" | "comment" | "treat";
  author_key: "vinay" | "ririn";
  summary: string;
  created_at: string;
  href: "/diary" | "/gallery" | "/treats";
}

export interface EntryReaction {
  id: string;
  entry_id: string;
  emoji: string;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface EntryComment {
  id: string;
  entry_id: string;
  body: string;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface DiaryEntryWithPhotos extends DiaryEntry {
  photos: SignedPhoto[];
  reactions?: EntryReaction[];
  comments?: EntryComment[];
}

export type GameKind = "truth" | "dare";
export type GameLevel = "sweet" | "deep" | "flirty";

export interface GamePromptRow {
  id: string;
  kind: GameKind;
  level: GameLevel;
  text_id: string;
  text_en: string;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface GameHistoryRow {
  id: string;
  kind: GameKind;
  level: GameLevel;
  prompt_text: string;
  player_key: "vinay" | "ririn";
  outcome: "done" | "skipped";
  note: string;
  created_at: string;
}

export type SharedBoothLayout = "split2" | "grid4" | "strip4";

export interface BoothSlotItem {
  index: number;
  owner: "vinay" | "ririn";
  storage_path: string;
  uploaded_by: "vinay" | "ririn";
  uploaded_at: string;
}

export interface SignedBoothSlotItem extends BoothSlotItem {
  signedUrl: string;
}

export interface BoothSessionRow {
  id: string;
  layout: SharedBoothLayout;
  slots: Array<BoothSlotItem | null>;
  filter_key: string;
  frame_key: string;
  stamp_key: string;
  caption: string;
  status: "open" | "saved";
  created_by_key: "vinay" | "ririn";
  created_at: string;
  updated_at: string;
}

export interface SignedBoothSession extends Omit<BoothSessionRow, "slots"> {
  slots: Array<SignedBoothSlotItem | null>;
}

export type DreamCategory = "japan_place" | "food_dish";

export interface DreamItemRow {
  id: string;
  category: DreamCategory;
  region: string;
  title: string;
  note: string;
  halal_friendly: boolean;
  voucher_from: "vinay" | "ririn" | null;
  rating: number | null;
  is_done: boolean;
  photo_path: string | null;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface SignedDreamItem extends DreamItemRow {
  signedPhotoUrl: string;
}

export type TreatOrderStatus =
  | "planned"
  | "ordered"
  | "on_the_way"
  | "delivered"
  | "loved";

export interface TreatOrderRow {
  id: string;
  from_person: "vinay" | "ririn";
  to_person: "vinay" | "ririn";
  country_code: string;
  platform: string;
  item_title: string;
  note: string;
  amount_label?: string;
  status: TreatOrderStatus;
  is_mystery: boolean;
  order_date: string;
  dream_item_id: string | null;
  photo_path: string | null;
  gallery_photo_id?: string | null;
  reply_note?: string;
  reply_emoji?: string;
  replied_at?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SignedTreatOrder extends TreatOrderRow {
  signedPhotoUrl: string;
  isMaskedForViewer: boolean;
}

export interface PartnerPreferencesRow {
  person_key: "vinay" | "ririn";
  country_code: string;
  fav_food_drinks: string;
  diet_spice_note: string;
  wishlist_gifts: string;
  sizes_colors: string;
  delivery_note: string;
  updated_at: string;
}

export type LoveCouponStatus = "available" | "redeemed" | "completed";

export interface LoveCouponRow {
  id: string;
  title: string;
  description: string;
  emoji: string;
  from_person: "vinay" | "ririn";
  to_person: "vinay" | "ririn";
  status: LoveCouponStatus;
  redeem_note: string;
  redeemed_at: string | null;
  created_at: string;
}

export type WatchMediaType = "movie" | "anime" | "kdrama" | "series";
export type WatchStatus = "to_watch" | "watching" | "watched";

export interface WatchlistItemRow {
  id: string;
  title: string;
  media_type: WatchMediaType;
  platform: string;
  status: WatchStatus;
  rating: number | null;
  memory_note: string;
  watched_on: string | null;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export type VoiceMood = "morning" | "goodnight" | "calm" | "miss_you" | "warm";

export interface VoiceNoteRow {
  id: string;
  title: string;
  mood: VoiceMood;
  storage_path: string;
  duration_sec: number | null;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface SignedVoiceNote extends VoiceNoteRow {
  signedAudioUrl: string;
}

export interface CoupleCountdownRow {
  id: string;
  title: string;
  target_date: string;
  emoji: string;
  is_yearly: boolean;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export type CheckinMood =
  | "calm"
  | "happy"
  | "tired"
  | "overthinking"
  | "missing"
  | "craving";

export interface MoodCheckinRow {
  person_key: "vinay" | "ririn";
  mood_key: CheckinMood;
  note: string;
  updated_at: string;
}

export type SleepState = "awake" | "sleepy" | "asleep";

export interface SleepStatusRow {
  person_key: "vinay" | "ririn";
  state: SleepState;
  updated_at: string;
}

export interface LovePulseRow {
  id: string;
  from_person: "vinay" | "ririn";
  to_person: "vinay" | "ririn";
  message: string;
  created_at: string;
}

export interface TimeCapsuleRow {
  id: string;
  title: string;
  body: string;
  unlock_date: string;
  seal_emoji: string;
  from_person: "vinay" | "ririn";
  to_person: "vinay" | "ririn";
  opened_at: string | null;
  created_at: string;
  isLockedForViewer?: boolean;
}

export type LifeChapter =
  | "beginning"
  | "long_distance"
  | "wedding"
  | "first_home"
  | "adventures"
  | "forever";

export interface LifeMomentRow {
  id: string;
  chapter: LifeChapter;
  title: string;
  story: string;
  moment_date: string;
  emoji: string;
  photo_path: string | null;
  gallery_photo_id: string | null;
  is_milestone: boolean;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export interface SignedLifeMoment extends LifeMomentRow {
  signedPhotoUrl: string;
}

export type ReminderRepeat = "once" | "monthly" | "yearly";
export type ReminderCategory = "love" | "anniversary" | "care" | "call" | "gift";

export interface CoupleReminderRow {
  id: string;
  title: string;
  note: string;
  remind_date: string;
  remind_time: string;
  repeat_rule: ReminderRepeat;
  category: ReminderCategory;
  emoji: string;
  for_person: "both" | "vinay" | "ririn";
  is_done: boolean;
  last_done_date: string | null;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export type MeetupPhase = "prep" | "travel" | "first_day" | "dream";

export interface MeetupStepRow {
  id: string;
  phase: MeetupPhase;
  title: string;
  note: string;
  emoji: string;
  is_done: boolean;
  target_date: string | null;
  sort_order: number;
  author_key: "vinay" | "ririn";
  created_at: string;
}

export type SavingsCurrency = "INR" | "IDR" | "USD" | "JPY";

export interface SavingsGoalRow {
  id: string;
  title: string;
  emoji: string;
  currency: SavingsCurrency;
  target_amount: number;
  saved_amount: number;
  note: string;
  author_key: "vinay" | "ririn";
  updated_at: string;
  created_at: string;
}

export interface ComfortNoteRow {
  id: string;
  mood_key: ComfortKey;
  title_id: string;
  body_id: string;
  title_en: string;
  body_en: string;
  updated_at: string;
  created_by?: string | null;
}

export type SongSourceType = "upload" | "youtube" | "spotify" | "link";

export interface SongRow {
  id: string;
  title: string;
  artist: string;
  note: string;
  source_type: SongSourceType;
  storage_path: string | null;
  external_url: string | null;
  created_at: string;
  created_by?: string | null;
}

export interface SignedSong extends SongRow {
  signedUrl: string;
}

export interface SharedLocationRow {
  id: string;
  person_key: string;
  display_name: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  place_label: string;
  updated_at: string;
}

export const MOOD_OPTIONS: Array<{ key: MoodKey; emoji: string; labelId: string; labelEn: string }> = [
  { key: "calm", emoji: "🤍", labelId: "Tenang", labelEn: "Calm" },
  { key: "happy", emoji: "💛", labelId: "Hangat", labelEn: "Warm" },
  { key: "grateful", emoji: "🥹", labelId: "Bersyukur", labelEn: "Grateful" },
  { key: "missing", emoji: "🌙", labelId: "Kangen", labelEn: "Missing You" },
  { key: "tired", emoji: "☕", labelId: "Lelah", labelEn: "Tired" },
  { key: "worried", emoji: "🫂", labelId: "Butuh Peluk", labelEn: "Need a Hug" },
];

export const MILESTONE_KEYS: MilestoneKey[] = [
  "honest_opening",
  "morning_vcall",
  "simple_warmth",
  "movie_date",
];
