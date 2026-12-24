export interface BilingualItem {
  id: string;
  en: string;
  idText: string;
}

export const SENTENCE_STARTERS: readonly BilingualItem[] = [
  { id: "cs1", en: "The moment my day feels lighter is when...", idText: "Saat hariku terasa lebih ringan adalah ketika..." },
  { id: "cs2", en: "When we finally walk through Tokyo together, I want to...", idText: "Saat kita akhirnya jalan di Tokyo bareng, aku ingin..." },
  { id: "cs3", en: "One little thing about you I never want to forget is...", idText: "Satu hal kecil tentangmu yang tak ingin kulupakan adalah..." },
  { id: "cs4", en: "On rainy Sunday mornings in our future home, we will...", idText: "Di Minggu pagi yang hujan di rumah kita nanti, kita akan..." },
  { id: "cs5", en: "If I could teleport to you for 5 minutes right now, I would...", idText: "Kalau aku bisa teleportasi 5 menit sekarang, aku akan..." },
  { id: "cs6", en: "I feel most loved when you quietly...", idText: "Aku merasa paling disayang saat kamu diam-diam..." },
];

export const PARTNER_TRIVIA_PROMPTS: readonly BilingualItem[] = [
  { id: "pt1", en: "Go-to comfort food on a tired night?", idText: "Makanan penghibur saat hari terasa lelah?" },
  { id: "pt2", en: "Dream first city to visit in Japan?", idText: "Kota impian pertama di Jepang?" },
  { id: "pt3", en: "Morning drink of choice?", idText: "Minuman favorit di pagi hari?" },
  { id: "pt4", en: "Sweetest time of day to talk?", idText: "Waktu paling nyaman untuk ngobrol?" },
  { id: "pt5", en: "Favorite movie or anime genre?", idText: "Genre film atau anime favorit?" },
  { id: "pt6", en: "Preferred weekend vibe (stay in vs go out)?", idText: "Akhir pekan ideal (di rumah atau jalan-jalan)?" },
];

export interface CompatibilityItem {
  id: string;
  dimensionEn: string;
  dimensionId: string;
  statementEn: string;
  statementId: string;
}

export const COMPATIBILITY_ITEMS: readonly CompatibilityItem[] = [
  { id: "cp1", dimensionEn: "Travel", dimensionId: "Liburan", statementEn: "Plan every stop ahead of time", statementId: "Menyusun jadwal liburan dengan rapi" },
  { id: "cp2", dimensionEn: "Food", dimensionId: "Kuliner", statementEn: "Love trying brand-new dishes", statementId: "Suka mencoba makanan baru" },
  { id: "cp3", dimensionEn: "Sleep", dimensionId: "Tidur", statementEn: "Enjoy staying up past midnight talking", statementId: "Suka ngobrol lewat tengah malam" },
  { id: "cp4", dimensionEn: "Date Night", dimensionId: "Kencan", statementEn: "Prefer cozy home movie nights", statementId: "Lebih suka nonton santai di rumah" },
  { id: "cp5", dimensionEn: "Love Style", dimensionId: "Gaya Cinta", statementEn: "Love little surprise treats & notes", statementId: "Suka kejutan kecil & catatan manis" },
  { id: "cp6", dimensionEn: "Memories", dimensionId: "Kenangan", statementEn: "Take lots of photos everywhere", statementId: "Suka foto-foto di setiap tempat" },
];

export interface EmojiStoryPrompt {
  id: string;
  answerEn: string;
  answerId: string;
  hintEn: string;
  hintId: string;
}

export const EMOJI_STORY_PROMPTS: readonly EmojiStoryPrompt[] = [
  { id: "es1", answerEn: "Eating halal ramen in Tokyo together", answerId: "Makan ramen halal bareng di Tokyo", hintEn: "Food + Japan!", hintId: "Makanan + Jepang!" },
  { id: "es2", answerEn: "Late-night movie call with popcorn", answerId: "Nonton bareng tengah malam sambil ngemil", hintEn: "Screen + Snack + Night", hintId: "Film + Camilan + Malam" },
  { id: "es3", answerEn: "Airport hug when we finally meet", answerId: "Pelukan bandara saat akhirnya bertemu", hintEn: "Travel + Love", hintId: "Perjalanan + Peluk" },
  { id: "es4", answerEn: "Taking cute Purikura photos", answerId: "Foto lucu di Purikura", hintEn: "Camera + Sparkles", hintId: "Kamera + Lucu" },
  { id: "es5", answerEn: "Rainy coffee morning chat", answerId: "Ngobrol pagi ditemani kopi & hujan", hintEn: "Weather + Drink", hintId: "Cuaca + Minuman" },
];

export interface MovieClueItem {
  id: string;
  title: string;
  clues: [string, string, string];
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export const MOVIE_CLUES: readonly MovieClueItem[] = [
  {
    id: "mv1",
    title: "Your Name (Kimi no Na wa)",
    clues: ["☄️ 🇯🇵 🔄 🎀", "Two teens mysteriously swap bodies across Japan.", "A comet, a red braided cord, and meeting on stairs."],
    options: ["Weathering With You", "Your Name", "A Silent Voice", "Spirited Away"],
    correctIndex: 1,
  },
  {
    id: "mv2",
    title: "Spirited Away",
    clues: ["🏮 🐉 🛁 🐷", "A young girl enters a magical bathhouse world.", "No-Face, a white dragon named Haku, and Studio Ghibli magic."],
    options: ["Spirited Away", "My Neighbor Totoro", "Ponyo", "Kiki's Delivery Service"],
    correctIndex: 0,
  },
  {
    id: "mv3",
    title: "My Neighbor Totoro",
    clues: ["☔ 🚌 🌲 🐾", "Two sisters move to the countryside near a giant forest spirit.", "Waiting at a rainy bus stop with a red umbrella and Catbus!"],
    options: ["Frozen", "Suzume", "My Neighbor Totoro", "Up"],
    correctIndex: 2,
  },
  {
    id: "mv4",
    title: "Up",
    clues: ["🎈 🏠 👴 🐕", "An unforgettable love montage at the very beginning.", "Thousands of colorful balloons lift a cozy house to Paradise Falls."],
    options: ["Up", "Coco", "Ratatouille", "Inside Out"],
    correctIndex: 0,
  },
  {
    id: "mv5",
    title: "Ratatouille",
    clues: ["🐭 👨‍🍳 🇫🇷 🍲", "Anyone can cook — even the tiniest secret chef in Paris!", "A food critic melts after tasting one comforting vegetable dish."],
    options: ["Chef", "Ratatouille", "The Menu", "Julie & Julia"],
    correctIndex: 1,
  },
];

export const WORD_CHAIN_STARTERS: readonly string[] = [
  "Tokyo", "Sakura", "Ramen", "Sunset", "Coffee", "Movie", "Hug", "Melody",
];

export const RAPID_FIRE_PROMPTS: readonly BilingualItem[] = [
  { id: "rf1", en: "Favorite color on your partner?", idText: "Warna favorit di pasanganmu?" },
  { id: "rf2", en: "First snack you'd buy in Japan?", idText: "Camilan pertama yang mau dibeli di Jepang?" },
  { id: "rf3", en: "One word describing today?", idText: "Satu kata yang menggambarkan hari ini?" },
  { id: "rf4", en: "Ice cream flavor right now?", idText: "Rasa es krim yang lagi diinginkan?" },
  { id: "rf5", en: "Best time to call?", idText: "Jam paling enak buat telepon?" },
  { id: "rf6", en: "Dream wedding flower?", idText: "Bunga impian untuk pernikahan?" },
  { id: "rf7", en: "Beach walk or city lights?", idText: "Jalan pantai atau lampu kota?" },
  { id: "rf8", en: "Song stuck in your head?", idText: "Lagu yang lagi terngiang?" },
  { id: "rf9", en: "Sweetest emoji?", idText: "Emoji paling manis?" },
  { id: "rf10", en: "Rain or sunshine?", idText: "Hujan atau cerah?" },
];

export const DRAW_WORDS: readonly string[] = [
  "Ramen", "Sakura", "Heart", "Airplane", "Camera", "Moon", "Popcorn",
  "Ring", "Cat", "Coffee", "Umbrella", "Sunset", "Gift", "Cake",
];

export interface DateNightTheme {
  id: string;
  emoji: string;
  titleEn: string;
  titleId: string;
  vibeEn: string;
  vibeId: string;
  activityHref: string;
  activityLabelEn: string;
  activityLabelId: string;
}

export const DATE_NIGHT_THEMES: readonly DateNightTheme[] = [
  {
    id: "tokyo",
    emoji: "🌸",
    titleEn: "Tokyo Cozy Night",
    titleId: "Malam Santai Tokyo",
    vibeEn: "Matcha, anime & dreaming about our first Japan street walk.",
    vibeId: "Matcha, anime & mimpi jalan bareng di jalanan Jepang.",
    activityHref: "/japan",
    activityLabelEn: "Open Japan Dreams",
    activityLabelId: "Buka Impian Jepang",
  },
  {
    id: "movie",
    emoji: "🍿",
    titleEn: "Movie & Snacks Date",
    titleId: "Kencan Nonton & Camilan",
    vibeEn: "Live video call watch party with popcorn & floating stickers!",
    vibeId: "Watch party live sambil video call & kirim stiker!",
    activityHref: "/dates",
    activityLabelEn: "Launch Watch Party",
    activityLabelId: "Buka Watch Party",
  },
  {
    id: "photo",
    emoji: "📸",
    titleEn: "Purikura Photo Night",
    titleId: "Malam Foto Purikura",
    vibeEn: "Snap cute combined couple frames in our Japanese Photo Booth!",
    vibeId: "Ambil foto couple lucu bareng di Photo Booth Jepang!",
    activityHref: "/booth",
    activityLabelEn: "Open Photo Booth",
    activityLabelId: "Buka Photo Booth",
  },
];

export const DAILY_CHALLENGES_POOL: readonly BilingualItem[] = [
  { id: "dc1", en: "Send a 10-second voice note saying one thing you appreciate about your partner today.", idText: "Kirim voice note 10 detik berisi 1 hal yang kamu syukuri dari pasanganmu hari ini." },
  { id: "dc2", en: "Share a photo of something warm, tasty, or pretty you saw today.", idText: "Bagikan 1 foto hal hangat, enak, atau indah yang kamu lihat hari ini." },
  { id: "dc3", en: "Create 1 new custom emoji or photo sticker together in our Sticker Studio!", idText: "Buat 1 stiker foto atau emoji kustom baru bareng di Studio Stiker!" },
  { id: "dc4", en: "Pick 1 Japanese dish neither of you has tried yet & add it to your Food Diary.", idText: "Pilih 1 makanan Jepang yang belum pernah dicoba & masukkan ke Food Diary." },
  { id: "dc5", en: "Write 3 rapid words describing how your partner makes you feel safe.", idText: "Tulis 3 kata cepat tentang bagaimana pasanganmu bikin hatimu merasa aman." },
  { id: "dc6", en: "Play 1 round of Memory Match or This or That together!", idText: "Mainkan 1 ronde Memory Match atau Ini atau Itu bersama!" },
  { id: "dc7", en: "Seal a tiny 1-sentence love note inside a future Time Capsule!", idText: "Simpan 1 kalimat cinta singkat di dalam Time Capsule masa depan!" },
];
