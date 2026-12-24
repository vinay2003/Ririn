export interface DualChoicePrompt {
  id: string;
  aEn: string;
  aId: string;
  bEn: string;
  bId: string;
  topic: string;
}

export interface SinglePrompt {
  id: string;
  textEn: string;
  textId: string;
}

export interface QuizQuestion {
  id: string;
  pack: "japan" | "love" | "food";
  questionEn: string;
  questionId: string;
  optionsEn: [string, string, string, string];
  optionsId: [string, string, string, string];
  tipEn: string;
  tipId: string;
  correctIndex: 0 | 1 | 2 | 3;
}

export interface WheelSlicePreset {
  id: string;
  labelEn: string;
  labelId: string;
  color: string;
  text: string;
}

export const WOULD_YOU_RATHER_PROMPTS: readonly DualChoicePrompt[] = [
  {
    id: "wyr1",
    topic: "Travel",
    aEn: "Sunrise walk under Tokyo sakura",
    aId: "Jalan pagi di bawah sakura Tokyo",
    bEn: "Late-night beach stargazing together",
    bId: "Menatap bintang di pantai malam berdua",
  },
  {
    id: "wyr2",
    topic: "Cozy",
    aEn: "Rainy movie marathon with warm ramen",
    aId: "Maraton film saat hujan sambil makan ramen",
    bEn: "Midnight rooftop coffee & deep talk",
    bId: "Ngopi tengah malam & ngobrol dari hati",
  },
  {
    id: "wyr3",
    topic: "Love",
    aEn: "Receive a handwritten love letter",
    aId: "Dapat surat cinta tulisan tangan",
    bEn: "Receive a 2-minute bedtime voice note",
    bId: "Dapat voice note pengantar tidur 2 menit",
  },
  {
    id: "wyr4",
    topic: "Food",
    aEn: "Street food tour in Osaka",
    aId: "Tur street food di Osaka",
    bEn: "Home-cooked dinner made together",
    bId: "Masak makan malam bareng di rumah",
  },
  {
    id: "wyr5",
    topic: "Future",
    aEn: "Cozy minimalist apartment in the city",
    aId: "Apartemen minimalis nyaman di kota",
    bEn: "Quiet wooden house with a garden",
    bId: "Rumah kayu tenang dengan taman kecil",
  },
  {
    id: "wyr6",
    topic: "Fun",
    aEn: "Matching pajamas & board games night",
    aId: "Piyama kembar & main board game malam",
    bEn: "Surprise weekend road trip with no map",
    bId: "Road trip dadakan akhir pekan tanpa peta",
  },
  {
    id: "wyr7",
    topic: "Date",
    aEn: "Always get the best coffee spot",
    aId: "Selalu dapat tempat ngopi terbaik",
    bEn: "Always find the prettiest sunset view",
    bId: "Selalu dapat pemandangan sunset terindah",
  },
  {
    id: "wyr8",
    topic: "Sweet",
    aEn: "Instant teleport for 1 hour daily",
    aId: "Teleportasi 1 jam setiap hari",
    bEn: "One unforgettable month-long trip yearly",
    bId: "Liburan 1 bulan penuh sekali setahun",
  },
  {
    id: "wyr9",
    topic: "Comfort",
    aEn: "Extra-long airport hug right now",
    aId: "Pelukan bandara paling lama sekarang",
    bEn: "Wake up next to each other tomorrow",
    bId: "Bangun tidur di sebelah satu sama lain besok",
  },
  {
    id: "wyr10",
    topic: "Photo",
    aEn: "100 goofy candid polaroids",
    aId: "100 polaroid candid lucu berdua",
    bEn: "1 timeless framed wedding portrait",
    bId: "1 potret pernikahan klasik dalam bingkai",
  },
];

export const THIS_OR_THAT_PROMPTS: readonly DualChoicePrompt[] = [
  { id: "tt1", topic: "Food", aEn: "🍜 Ramen", aId: "🍜 Ramen", bEn: "🍣 Sushi", bId: "🍣 Sushi" },
  { id: "tt2", topic: "Time", aEn: "🌅 Sunrise", aId: "🌅 Matahari Terbit", bEn: "🌇 Sunset", bId: "🌇 Matahari Terbenam" },
  { id: "tt3", topic: "Drink", aEn: "☕ Coffee", aId: "☕ Kopi", bEn: "🍵 Matcha", bId: "🍵 Matcha" },
  { id: "tt4", topic: "Trip", aEn: "🏖️ Beach", aId: "🏖️ Pantai", bEn: "🏔️ Mountains", bId: "🏔️ Gunung" },
  { id: "tt5", topic: "Date", aEn: "🎬 Cinema", aId: "🎬 Bioskop", bEn: "🛋️ Couch Movie", bId: "🛋️ Nonton di Sofa" },
  { id: "tt6", topic: "Love", aEn: "📞 Video Call", aId: "📞 Video Call", bEn: "💌 Long Texts", bId: "💌 Chat Panjang" },
  { id: "tt7", topic: "Taste", aEn: "🍰 Sweet", aId: "🍰 Manis", bEn: "🌶️ Spicy", bId: "🌶️ Pedas" },
  { id: "tt8", topic: "Weather", aEn: "🌧️ Rainy Day", aId: "🌧️ Hari Hujan", bEn: "☀️ Sunny Day", bId: "☀️ Hari Cerah" },
  { id: "tt9", topic: "Sleep", aEn: "🦉 Night Owl", aId: "🦉 Begadang", bEn: "🐦 Early Bird", bId: "🐦 Bangun Pagi" },
  { id: "tt10", topic: "Japan", aEn: "🗼 Tokyo", aId: "🗼 Tokyo", bEn: "⛩️ Kyoto", bId: "⛩️ Kyoto" },
  { id: "tt11", topic: "Pet", aEn: "🐱 Cat", aId: "🐱 Kucing", bEn: "🐶 Dog", bId: "🐶 Anjing" },
  { id: "tt12", topic: "Style", aEn: "📸 Photos", aId: "📸 Foto", bEn: "🎥 Videos", bId: "🎥 Video" },
  { id: "tt13", topic: "Sweet", aEn: "🤗 Long Hug", aId: "🤗 Peluk Lama", bEn: "🤝 Holding Hands", bId: "🤝 Pegang Tangan" },
  { id: "tt14", topic: "Snack", aEn: "🍦 Ice Cream", aId: "🍦 Es Krim", bEn: "🍩 Donuts", bId: "🍩 Donat" },
  { id: "tt15", topic: "Vibe", aEn: "🎶 Music On", aId: "🎶 Dengar Musik", bEn: "🤫 Quiet Talk", bId: "🤫 Ngobrol Tenang" },
];

export const MOST_LIKELY_PROMPTS: readonly SinglePrompt[] = [
  { id: "ml1", textEn: "Fall asleep 10 minutes into a movie?", textId: "Ketiduran 10 menit setelah film mulai?" },
  { id: "ml2", textEn: "Cry first during a sweet anime or romance?", textId: "Menangis duluan saat nonton anime/drama romantis?" },
  { id: "ml3", textEn: "Order dessert before even finishing dinner?", textId: "Pesan dessert padahal makan malam belum habis?" },
  { id: "ml4", textEn: "Take 20 selfies just to send 1 cute photo?", textId: "Ambil 20 selfie cuma demi kirim 1 foto lucu?" },
  { id: "ml5", textEn: "Say 'I miss you' first in the morning?", textId: "Bilang 'kangen' duluan di pagi hari?" },
  { id: "ml6", textEn: "Get lost in Tokyo checking out snack shops?", textId: "Nyasar di Tokyo gara-gara mampir toko camilan?" },
  { id: "ml7", textEn: "Plan the whole surprise birthday dinner?", textId: "Merencanakan kejutan makan malam ulang tahun?" },
  { id: "ml8", textEn: "Start laughing at a serious moment?", textId: "Ketawa sendiri di momen yang seharusnya serius?" },
  { id: "ml9", textEn: "Stay up way past midnight just talking?", textId: "Begadang lewat tengah malam cuma buat ngobrol?" },
  { id: "ml10", textEn: "Give the warmest hug after a hard day?", textId: "Memberi pelukan paling hangat setelah hari berat?" },
];

export const NEVER_HAVE_I_EVER_PROMPTS: readonly SinglePrompt[] = [
  { id: "nh1", textEn: "Smiled at my phone in public reading our chat.", textId: "Senyum-senyum sendiri di tempat umum baca chat kita." },
  { id: "nh2", textEn: "Saved a screenshot of something cute my partner said.", textId: "Menyimpan screenshot kalimat manis dari pasangan." },
  { id: "nh3", textEn: "Pretended not to be sleepy just to keep talking.", textId: "Pura-pura belum ngantuk biar bisa lanjut ngobrol." },
  { id: "nh4", textEn: "Stayed up thinking about our first real hug.", textId: "Begadang membayangkan pelukan pertama kita nanti." },
  { id: "nh5", textEn: "Eaten snacks at 2 AM during a video call.", textId: "Ngemil jam 2 pagi sambil video call." },
  { id: "nh6", textEn: "Re-read our old diary notes when missing each other.", textId: "Baca ulang catatan diary lama saat lagi kangen." },
  { id: "nh7", textEn: "Sent a voice note and replayed it to check how I sounded.", textId: "Kirim voice note lalu diputar ulang buat cek suara sendiri." },
  { id: "nh8", textEn: "Daydreamed about walking through Kyoto streets together.", textId: "Melamun jalan-jalan di Kyoto berdua." },
  { id: "nh9", textEn: "Started typing a long message, deleted it, then wrote 'miss you'.", textId: "Ngetik panjang, dihapus semua, terus cuma kirim 'kangen'." },
  { id: "nh10", textEn: "Kept a favorite photo of us as my wallpaper or locked album.", textId: "Jadikan foto favorit kita sebagai wallpaper." },
];

export const LOVE_QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: "q1",
    pack: "japan",
    questionEn: "Which city in Japan is famous for bowing deer and peaceful temples?",
    questionId: "Kota di Jepang yang terkenal dengan rusa ramah dan kuil tenang?",
    optionsEn: ["Osaka", "Nara", "Sapporo", "Yokohama"],
    optionsId: ["Osaka", "Nara", "Sapporo", "Yokohama"],
    tipEn: "Nara Park is an easy scenic day trip from Kyoto!",
    tipId: "Taman Nara mudah dikunjungi seharian dari Kyoto!",
    correctIndex: 1,
  },
  {
    id: "q2",
    pack: "japan",
    questionEn: "What Japanese word means 'together forever'?",
    questionId: "Ungkapan Jepang yang berarti 'bersama selamanya'?",
    optionsEn: ["Itadakimasu", "Arigatou", "Zutto issho", "Oyasumi"],
    optionsId: ["Itadakimasu", "Arigatou", "Zutto issho", "Oyasumi"],
    tipEn: "ずっと一緒 (Zutto issho) — a classic Purikura sticker phrase!",
    tipId: "ずっと一緒 (Zutto issho) — favorit stiker Purikura!",
    correctIndex: 2,
  },
  {
    id: "q3",
    pack: "food",
    questionEn: "Which popular Osaka street snack is cooked in round molds?",
    questionId: "Camilan jalanan khas Osaka yang berbentuk bulat?",
    optionsEn: ["Takoyaki", "Onigiri", "Tempura", "Udon"],
    optionsId: ["Takoyaki", "Onigiri", "Tempura", "Udon"],
    tipEn: "Careful on the first bite — fresh takoyaki is hot inside!",
    tipId: "Hati-hati gigitan pertama — dalamnya panas banget!",
    correctIndex: 0,
  },
  {
    id: "q4",
    pack: "food",
    questionEn: "Which Japanese green tea dessert is Kyoto especially famous for?",
    questionId: "Dessert teh hijau Jepang yang paling terkenal di Kyoto?",
    optionsEn: ["Mochi durian", "Matcha parfait", "Tiramisu", "Churros"],
    optionsId: ["Mochi durian", "Matcha parfait", "Tiramisu", "Churros"],
    tipEn: "Uji matcha in Kyoto is creamy and naturally sweet.",
    tipId: "Matcha Uji di Kyoto lembut dan aromanya khas.",
    correctIndex: 1,
  },
  {
    id: "q5",
    pack: "love",
    questionEn: "What matters most for strong long-distance trust?",
    questionId: "Hal terpenting untuk menjaga kepercayaan LDR?",
    optionsEn: ["Replying in 1 second", "Gentle honest communication", "Never disagreeing", "Posting online daily"],
    optionsId: ["Balas 1 detik", "Komunikasi jujur & lembut", "Tidak pernah beda pendapat", "Posting tiap hari"],
    tipEn: "Calm honesty always beats perfection.",
    tipId: "Kejujuran yang tenang selalu lebih baik dari kesempurnaan.",
    correctIndex: 1,
  },
  {
    id: "q6",
    pack: "love",
    questionEn: "Which small ritual builds daily closeness across time zones?",
    questionId: "Kebiasaan kecil yang bikin makin dekat walau beda zona waktu?",
    optionsEn: ["Morning/goodnight check-in", "Ignoring tired days", "Skipping video calls", "Keeping secrets"],
    optionsId: ["Sapaan pagi & malam", "Mengabaikan hari lelah", "Menghindari vcall", "Memendam cerita"],
    tipEn: "Even a 10-second voice note makes the heart feel safe.",
    tipId: "Voice note 10 detik pun sudah bikin hati merasa tenang.",
    correctIndex: 0,
  },
  {
    id: "q7",
    pack: "japan",
    questionEn: "What is the best season to see pink cherry blossoms in Tokyo?",
    questionId: "Musim terbaik melihat bunga sakura bermekaran di Tokyo?",
    optionsEn: ["Winter (Jan)", "Spring (Late Mar–Apr)", "Summer (Aug)", "Autumn (Nov)"],
    optionsId: ["Dingin (Jan)", "Semi (Akhir Mar–Apr)", "Panas (Agu)", "Gugur (Nov)"],
    tipEn: "Autumn (Nov) is equally dreamy with glowing red maple leaves!",
    tipId: "Musim gugur (Nov) juga cantik banget dengan daun merah momiji!",
    correctIndex: 1,
  },
  {
    id: "q8",
    pack: "food",
    questionEn: "What rice-ball convenience store staple is perfect for road trips?",
    questionId: "Nasi kepal praktis di konbini Jepang yang cocok buat jalan-jalan?",
    optionsEn: ["Onigiri", "Gyoza", "Katsu", "Soba"],
    optionsId: ["Onigiri", "Gyoza", "Katsu", "Soba"],
    tipEn: "Look for halal-checked tuna mayo or plum flavors!",
    tipId: "Selalu cek label bahan halal saat belanja di konbini!",
    correctIndex: 0,
  },
];

export const DEFAULT_LOVE_WHEEL_SLICES: readonly WheelSlicePreset[] = [
  { id: "lw1", labelEn: "Voice Note 💛", labelId: "Voice Note 💛", color: "#EAB848", text: "#2B221D" },
  { id: "lw2", labelEn: "Cute Selfie", labelId: "Selfie Lucu", color: "#C26D7A", text: "#FFFFFF" },
  { id: "lw3", labelEn: "Order Treat 🎁", labelId: "Traktir 🎁", color: "#F4E2B8", text: "#2B221D" },
  { id: "lw4", labelEn: "Movie Night", labelId: "Nonton Bareng", color: "#635699", text: "#FFFFFF" },
  { id: "lw5", labelEn: "3 Compliments", labelId: "3 Pujian", color: "#5E8268", text: "#FFFFFF" },
  { id: "lw6", labelEn: "Love Coupon", labelId: "Kupon Cinta", color: "#2C2420", text: "#FFE3A3" },
];
