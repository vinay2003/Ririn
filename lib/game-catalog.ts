export type GameCategorySlug = "romantic" | "fun" | "competitive" | "date_night";
export type GameAvailability = "playable" | "upcoming";
export type GameModeFilter = "all" | "solo" | "local" | "online";

export interface GameCatalogItem {
  number: number;
  slug: string;
  category: GameCategorySlug;
  titleEn: string;
  titleId: string;
  taglineEn: string;
  taglineId: string;
  rulesEn: string;
  rulesId: string;
  emoji: string;
  minPlayers: number;
  maxPlayers: number;
  avgMinutes: number;
  supportsSolo: boolean;
  supportsLocal: boolean;
  supportsOnline: boolean;
  status: GameAvailability;
  href?: string;
  plannedPhase?: string;
}

export interface GameCategoryMeta {
  slug: GameCategorySlug;
  titleEn: string;
  titleId: string;
  subtitleEn: string;
  subtitleId: string;
  emoji: string;
  badgeVariant: "romantic" | "fun" | "competitive" | "date";
  gradientLight: string;
  accentHex: string;
}

export const GAME_CATEGORIES: readonly GameCategoryMeta[] = [
  {
    slug: "romantic",
    titleEn: "Romantic",
    titleId: "Romantis",
    subtitleEn: "Warm questions, honest hearts & deeper connection",
    subtitleId: "Pertanyaan hangat, jujur & bikin makin dekat",
    emoji: "💛",
    badgeVariant: "romantic",
    gradientLight: "from-cat-romantic/25 via-paper-cream to-cat-romantic/10",
    accentHex: "#c26d7a",
  },
  {
    slug: "fun",
    titleEn: "Fun Couple",
    titleId: "Seru Berdua",
    subtitleEn: "Playful laughter, emojis, movies & memory games",
    subtitleId: "Tawa bareng, emoji, tebak film & memori",
    emoji: "🎉",
    badgeVariant: "fun",
    gradientLight: "from-cat-fun/25 via-paper-cream to-cat-fun/10",
    accentHex: "#c88f2e",
  },
  {
    slug: "competitive",
    titleEn: "Competitive",
    titleId: "Kompetitif",
    subtitleEn: "Classic live PvP boards, reflexes & drawing battles",
    subtitleId: "Duel papan klasik, refleks & tebak gambar",
    emoji: "⚔️",
    badgeVariant: "competitive",
    gradientLight: "from-cat-competitive/25 via-paper-cream to-cat-competitive/10",
    accentHex: "#635699",
  },
  {
    slug: "date_night",
    titleEn: "Date Night",
    titleId: "Malam Kencan",
    subtitleEn: "Guided virtual dates & daily streak rituals",
    subtitleId: "Kencan virtual terpandu & tantangan harian",
    emoji: "🌙",
    badgeVariant: "date",
    gradientLight: "from-cat-date/25 via-paper-cream to-cat-date/10",
    accentHex: "#4d7d60",
  },
] as const;

export const GAME_CATALOG: readonly GameCatalogItem[] = [
  // CATEGORY A: ROMANTIC (8)
  {
    number: 1,
    slug: "truth-or-dare",
    category: "romantic",
    titleEn: "Truth or Dare Dish",
    titleId: "Dish Truth or Dare",
    taglineEn: "Live 2-player spinning dish — strict alternating turns!",
    taglineId: "Dish putar live berdua — giliran bergantian otomatis!",
    rulesEn:
      "Both partners must be online. Spin the Name Dish to pick who starts, then alternate turns spinning Truth or Dare.",
    rulesId:
      "Keduanya wajib online. Putar Dish Nama untuk memilih siapa mulai duluan, lalu gantian memutar Truth atau Dare.",
    emoji: "🎯",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 10,
    supportsSolo: false,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/truth-or-dare",
  },
  {
    number: 2,
    slug: "would-you-rather",
    category: "romantic",
    titleEn: "Would You Rather?",
    titleId: "Lebih Pilih Mana?",
    taglineEn: "Pick secretly between two sweet dilemmas & flip together.",
    taglineId: "Pilih diam-diam antara dua pilihan lalu buka bareng.",
    rulesEn:
      "10 rounds. Both secretly pick Option A or B. Choices reveal simultaneously to score match points!",
    rulesId:
      "10 ronde. Keduanya memilih A atau B secara rahasia. Pilihan terbuka bersamaan untuk poin kecocokan!",
    emoji: "⚖️",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 5,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/would-you-rather",
  },
  {
    number: 3,
    slug: "know-your-partner",
    category: "romantic",
    titleEn: "How Well Do You Know Me?",
    titleId: "Seberapa Kenal Pasangan?",
    taglineEn: "Lock secret answers & challenge your partner to guess.",
    taglineId: "Kunci jawaban rahasia & tantang pasanganmu menebak.",
    rulesEn:
      "Partner A sets 6 secret answers, Partner B guesses live. Swap roles after reveal!",
    rulesId:
      "Pasangan A mengisi 6 jawaban rahasia, Pasangan B menebak langsung. Tukar peran setelah terbuka!",
    emoji: "🧠",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 8,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/know-your-partner",
  },
  {
    number: 4,
    slug: "love-quiz",
    category: "romantic",
    titleEn: "Love Quiz",
    titleId: "Kuis Cinta",
    taglineEn: "Timed themed quiz packs on dreams, food & love.",
    taglineId: "Kuis bertema impian, makanan & cerita cinta.",
    rulesEn:
      "Choose a pack and answer 10 quick multiple-choice questions to earn your couple insight card.",
    rulesId:
      "Pilih paket dan jawab 10 pertanyaan cepat untuk mendapatkan kartu wawasan berdua.",
    emoji: "💌",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 5,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/love-quiz",
  },
  {
    number: 5,
    slug: "spin-love-wheel",
    category: "romantic",
    titleEn: "Spin the Love Wheel",
    titleId: "Roda Cinta",
    taglineEn: "Customizable wheel for date ideas, treats & sweet tasks.",
    taglineId: "Roda kustom untuk ide kencan, traktiran & tantangan manis.",
    rulesEn:
      "Pick a preset or add your own custom slices. Spin together and save the result to Reminders or Coupons!",
    rulesId:
      "Pilih template atau tambahkan sendiri. Putar bareng lalu simpan hasilnya ke Pengingat atau Kupon!",
    emoji: "🎡",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 3,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/spin-love-wheel",
  },
  {
    number: 6,
    slug: "complete-my-sentence",
    category: "romantic",
    titleEn: "Complete My Sentence",
    titleId: "Lengkapi Kalimatku",
    taglineEn: "Finish heartfelt prompts together & save as quote cards.",
    taglineId: "Lengkapi kalimat romantis lalu simpan jadi kenangan.",
    rulesEn:
      "6 alternating rounds. One starts a sentence, the other finishes it — reveal framed like a handwritten keepsake!",
    rulesId:
      "6 ronde bergantian. Satu memulai kalimat, pasangan melengkapi — terbuka seperti kartu tulisan tangan!",
    emoji: "✍️",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 6,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/complete-my-sentence",
  },
  {
    number: 7,
    slug: "guess-my-answer",
    category: "romantic",
    titleEn: "Guess My Answer",
    titleId: "Tebak Jawabanku",
    taglineEn: "Write your answer AND predict what your partner will say.",
    taglineId: "Tulis jawabanmu sekaligus tebak jawaban pasanganmu.",
    rulesEn:
      "Both submit blindly in 2 steps: your answer & your guess for partner. Reveal together & score matches!",
    rulesId:
      "Keduanya kirim diam-diam: jawabanmu & tebakanmu untuk pasangan. Buka bersamaan untuk poin!",
    emoji: "🔮",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 7,
    supportsSolo: false,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/guess-my-answer",
  },
  {
    number: 8,
    slug: "compatibility-challenge",
    category: "romantic",
    titleEn: "Love Compatibility",
    titleId: "Tes Kecocokan",
    taglineEn: "Rate 12 habits & see your real overlap chart.",
    taglineId: "Nilai 12 kebiasaan & lihat grafik kecocokan asli.",
    rulesEn:
      "Both score travel, food, sleep, and conflict prompts from 1–5. Real overlap % calculated after both finish!",
    rulesId:
      "Nilai gaya traveling, makan, tidur & komunikasi 1–5. Persentase kecocokan asli muncul setelah berdua selesai!",
    emoji: "💞",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 6,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/compatibility-challenge",
  },

  // CATEGORY B: FUN COUPLE (8)
  {
    number: 9,
    slug: "most-likely-to",
    category: "fun",
    titleEn: "Who Is More Likely To?",
    titleId: "Siapa yang Paling Mungkin?",
    taglineEn: "Vote Vinay or Ririn secretly on funny everyday prompts.",
    taglineId: "Pilih diam-diam Vinay atau Ririn untuk momen lucu.",
    rulesEn:
      "10 rapid rounds. Vote simultaneously on who fits the card best — bonus points when you both agree!",
    rulesId:
      "10 ronde cepat. Pilih bersamaan siapa yang paling cocok — poin bonus kalau jawaban kalian sama!",
    emoji: "🤭",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 5,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/most-likely-to",
  },
  {
    number: 10,
    slug: "never-have-i-ever",
    category: "fun",
    titleEn: "Never Have I Ever",
    titleId: "Belum Pernah / Pernah",
    taglineEn: "Start with 5 hearts — lose one if you've done it!",
    taglineId: "Mulai dengan 5 hati — berkurang kalau pernah melakukan!",
    rulesEn:
      "Tap 'I Have' or 'Never' together. Share the funny backstory whenever someone loses a heart!",
    rulesId:
      "Tekan 'Pernah' atau 'Belum' bareng. Ceritakan kisah lucunya setiap ada hati yang berkurang!",
    emoji: "🙈",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 6,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/never-have-i-ever",
  },
  {
    number: 11,
    slug: "emoji-love-story",
    category: "fun",
    titleEn: "Emoji Love Story",
    titleId: "Cerita Emoji Cinta",
    taglineEn: "Tell a story using 5 emojis from our custom picker.",
    taglineId: "Ceritakan kisah pakai 5 emoji dari koleksi kita.",
    rulesEn:
      "Pick 4–6 emojis to describe a secret prompt or memory. Your partner gets 3 guesses to crack it!",
    rulesId:
      "Pilih 4–6 emoji untuk menggambarkan petunjuk rahasia. Pasangan punya 3 kesempatan menebak!",
    emoji: "📖",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 5,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/emoji-love-story",
  },
  {
    number: 12,
    slug: "guess-the-movie",
    category: "fun",
    titleEn: "Guess the Movie",
    titleId: "Tebak Film & Anime",
    taglineEn: "Decode emoji clues & hints — add winners to Watchlist!",
    taglineId: "Tebak dari emoji & petunjuk — simpan ke Watchlist!",
    rulesEn:
      "3 progressive clues per movie (30 → 20 → 10 pts). Guess faster than your partner across Romance & Anime packs.",
    rulesId:
      "3 petunjuk bertahap per film (30 → 20 → 10 poin). Tebak lebih cepat dari pasanganmu!",
    emoji: "🎬",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 6,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/guess-the-movie",
  },
  {
    number: 13,
    slug: "this-or-that",
    category: "fun",
    titleEn: "This or That",
    titleId: "Ini atau Itu",
    taglineEn: "5-second lightning duel for food, travel & cozy nights.",
    taglineId: "Duel kilat 5 detik soal makanan, liburan & malam santai.",
    rulesEn:
      "15 fast rounds, 5 seconds per pick. Build a Match Combo streak together!",
    rulesId:
      "15 ronde cepat, 5 detik per pilihan. Kumpulkan combo kecocokan beruntun!",
    emoji: "⚡",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 3,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/this-or-that",
  },
  {
    number: 14,
    slug: "memory-match",
    category: "fun",
    titleEn: "Memory Match",
    titleId: "Cocokkan Memori",
    taglineEn: "Flip cute icons — or your own Gallery photos!",
    taglineId: "Buka kartu ikon lucu — atau foto dari Galeri kita!",
    rulesEn:
      "Match pairs to score and go again! Supports Easy (4×3), Medium (4×4), and Hard (5×4) grids.",
    rulesId:
      "Cocokkan pasangan untuk dapat giliran lagi! Tersedia mode Mudah, Sedang, dan Sulit.",
    emoji: "🃏",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 4,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/memory-match",
  },
  {
    number: 15,
    slug: "word-association",
    category: "fun",
    titleEn: "Word Association",
    titleId: "Sambung Kata",
    taglineEn: "Keep the word chain alive before the 7-second clock hits 0.",
    taglineId: "Jaga rantai kata tetap hidup sebelum 7 detik habis!",
    rulesEn:
      "Alternate typing connected words with zero repeats. Beat your all-time longest chain record!",
    rulesId:
      "Bergantian mengetik kata berhubungan tanpa mengulang. Pecahkan rekor rantai terpanjang!",
    emoji: "🔗",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 4,
    supportsSolo: false,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/word-association",
  },
  {
    number: 16,
    slug: "rapid-fire",
    category: "fun",
    titleEn: "Rapid Fire Questions",
    titleId: "Tanya Jawab Kilat",
    taglineEn: "60-second hot seat! Answer as many as you can aloud.",
    taglineId: "Kursi panas 60 detik! Jawab sebanyak mungkin.",
    rulesEn:
      "One partner answers on voice/call for 60s while the other taps Next. Swap seats after buzzer!",
    rulesId:
      "Satu menjawab lewat suara/call selama 60 detik, pasangan menekan Lanjut. Tukar posisi setelah waktu habis!",
    emoji: "🔥",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 3,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/rapid-fire",
  },

  // CATEGORY C: COMPETITIVE MULTIPLAYER (6)
  {
    number: 17,
    slug: "tic-tac-toe",
    category: "competitive",
    titleEn: "Tic Tac Toe",
    titleId: "Tic Tac Toe",
    taglineEn: "Play Best-of-3 with cute heart tokens or vs smart bot.",
    taglineId: "Main Best-of-3 pakai simbol hati atau lawan bot.",
    rulesEn:
      "Line up 3 tokens horizontally, vertically, or diagonally. Server-validated turns in online mode.",
    rulesId:
      "Susun 3 simbol berurutan mendatar, tegak, atau miring. Giliran divalidasi server saat online.",
    emoji: "⭕",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 2,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/tic-tac-toe",
  },
  {
    number: 18,
    slug: "rock-paper-scissors",
    category: "competitive",
    titleEn: "Rock Paper Scissors",
    titleId: "Batu Gunting Kertas",
    taglineEn: "Blind throw duel + romantic Love Edition mode.",
    taglineId: "Duel suit rahasia + edisi romantis Spesial.",
    rulesEn:
      "Best-of-5 simultaneous blind commits — neither player sees the move until reveal!",
    rulesId:
      "Best-of-5 dengan pilihan tersembunyi — lawan tidak bisa melihat sampai dibuka bersamaan!",
    emoji: "✌️",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 2,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/rock-paper-scissors",
  },
  {
    number: 19,
    slug: "connect-four",
    category: "competitive",
    titleEn: "Connect Four",
    titleId: "Sambung Empat",
    taglineEn: "Drop gold & rose discs to connect 4 in a 7×6 grid.",
    taglineId: "Jatuhkan koin emas & rose untuk menyambung 4.",
    rulesEn:
      "Tap any column to drop a disc. First to connect 4 in any direction wins the round!",
    rulesId:
      "Ketuk kolom untuk menjatuhkan koin. Pertama menyambung 4 ke segala arah menang!",
    emoji: "🔴",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 5,
    supportsSolo: true,
    supportsLocal: true,
    supportsOnline: true,
    status: "playable",
    href: "/play/connect-four",
  },
  {
    number: 20,
    slug: "reaction-speed",
    category: "competitive",
    titleEn: "Reaction Speed",
    titleId: "Adu Kecepatan Refleks",
    taglineEn: "Tap the instant the screen flashes GOLD — no false starts!",
    taglineId: "Ketuk begitu layar jadi EMAS — jangan curi start!",
    rulesEn:
      "5 rounds with random delays. Lowest average ms wins; early taps count as false starts!",
    rulesId:
      "5 ronde jeda acak. Rata-rata ms tercepat menang; ketuk terlalu cepat dianggap false start!",
    emoji: "⏱️",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 2,
    supportsSolo: true,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/reaction-speed",
  },
  {
    number: 21,
    slug: "number-guess-battle",
    category: "competitive",
    titleEn: "Number Guess Battle",
    titleId: "Duel Tebak Angka",
    taglineEn: "Crack your partner's secret 1–100 code first!",
    taglineId: "Tebak kode rahasia 1–100 milik pasanganmu duluan!",
    rulesEn:
      "Both lock secret numbers server-side. Follow Higher ↑ / Lower ↓ clues and shrinking range bar.",
    rulesId:
      "Keduanya kunci angka rahasia di server. Ikuti petunjuk Lebih Tinggi / Lebih Rendah.",
    emoji: "🔢",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 4,
    supportsSolo: true,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/number-guess-battle",
  },
  {
    number: 22,
    slug: "draw-and-guess",
    category: "competitive",
    titleEn: "Draw and Guess",
    titleId: "Gambar & Tebak",
    taglineEn: "Live touch canvas streamed in real time — save art to Gallery!",
    taglineId: "Kanvas gambar live — simpan hasilnya ke Galeri!",
    rulesEn:
      "60s per turn. Sketch a secret word using colors & brush sizes while your partner guesses live!",
    rulesId:
      "60 detik per giliran. Gambar kata rahasia saat pasanganmu menebak secara langsung!",
    emoji: "🎨",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 8,
    supportsSolo: false,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/draw-and-guess",
  },

  // CATEGORY D: RELATIONSHIP & DATE NIGHT (2 + 2 Bonus)
  {
    number: 23,
    slug: "virtual-date-night",
    category: "date_night",
    titleEn: "Virtual Date Night",
    titleId: "Kencan Virtual Berdua",
    taglineEn: "Guided 4-stage date: Mood → Warmup → Activity → Goodnight Note.",
    taglineId: "Kencan 4 tahap: Mood → Warmup → Aktivitas → Catatan Malam.",
    rulesEn:
      "Pick a theme like 'Tokyo Cozy Night', complete each step together, and save the keepsake to Diary!",
    rulesId:
      "Pilih tema seperti 'Malam Santai Tokyo', jalani tiap tahap bareng, lalu simpan ke Diary!",
    emoji: "🕯️",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 20,
    supportsSolo: false,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/virtual-date-night",
  },
  {
    number: 24,
    slug: "daily-couple-challenge",
    category: "date_night",
    titleEn: "Daily Couple Challenge",
    titleId: "Tantangan Harian Berdua",
    taglineEn: "One fresh mini-challenge every day to grow your streak!",
    taglineId: "Satu tantangan mini tiap hari untuk jaga streak!",
    rulesEn:
      "Rotates automatically every day. Both partners complete it to extend the couple streak flame!",
    rulesId:
      "Berganti otomatis setiap hari. Keduanya selesai = streak pasangan makin panjang!",
    emoji: "📅",
    minPlayers: 1,
    maxPlayers: 2,
    avgMinutes: 3,
    supportsSolo: true,
    supportsLocal: false,
    supportsOnline: true,
    status: "playable",
    href: "/play/daily-couple-challenge",
  },
  {
    number: 25,
    slug: "song-lyric-challenge",
    category: "fun",
    titleEn: "Song Lyric Challenge",
    titleId: "Tebak Lirik Lagu",
    taglineEn: "Bonus game linked with Our Songs & Voice Notes!",
    taglineId: "Game bonus terhubung ke Lagu Kita & Voice Note!",
    rulesEn:
      "Hum a 5-second clip or read one lyric line while your partner guesses the song title!",
    rulesId:
      "Senandungkan 5 detik atau baca 1 baris lirik saat pasanganmu menebak judul lagunya!",
    emoji: "🎵",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 5,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "upcoming",
    plannedPhase: "Bonus",
  },
  {
    number: 26,
    slug: "purikura-caption-battle",
    category: "date_night",
    titleEn: "Purikura Caption Battle",
    titleId: "Adu Caption Foto",
    taglineEn: "Bonus game using random photos from Our Gallery!",
    taglineId: "Game bonus memakai foto acak dari Galeri Kita!",
    rulesEn:
      "Pull a memory photo, write the cutest or funniest caption, and vote together for the winner!",
    rulesId:
      "Ambil 1 foto kenangan, tulis caption paling lucu/manis, lalu vote pemenangnya bareng!",
    emoji: "📸",
    minPlayers: 2,
    maxPlayers: 2,
    avgMinutes: 4,
    supportsSolo: false,
    supportsLocal: true,
    supportsOnline: true,
    status: "upcoming",
    plannedPhase: "Bonus",
  },
] as const;

export function getCategoryMeta(slug: string): GameCategoryMeta | undefined {
  return GAME_CATEGORIES.find((c) => c.slug === slug);
}

export function filterGameCatalog(opts: {
  query?: string;
  category?: "all" | GameCategorySlug;
  mode?: GameModeFilter;
  status?: "all" | GameAvailability;
  sort?: "number" | "shortest";
}): GameCatalogItem[] {
  const q = (opts.query ?? "").trim().toLowerCase();
  const list = GAME_CATALOG.filter((game) => {
    if (opts.category && opts.category !== "all" && game.category !== opts.category) {
      return false;
    }
    if (opts.status && opts.status !== "all" && game.status !== opts.status) {
      return false;
    }
    if (opts.mode === "solo" && !game.supportsSolo) return false;
    if (opts.mode === "local" && !game.supportsLocal) return false;
    if (opts.mode === "online" && !game.supportsOnline) return false;
    if (q) {
      const hay =
        `${game.titleEn} ${game.titleId} ${game.taglineEn} ${game.taglineId} ${game.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (opts.sort === "shortest") {
    return [...list].sort((a, b) => a.avgMinutes - b.avgMinutes || a.number - b.number);
  }
  return [...list].sort((a, b) => a.number - b.number);
}
