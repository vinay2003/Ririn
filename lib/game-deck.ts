import type { GameKind, GameLevel } from "@/lib/types";

export interface BuiltinGameCard {
  id: string;
  kind: GameKind;
  level: GameLevel;
  textId: string;
  textEn: string;
}

/**
 * Curated bilingual Truth or Dare deck for a long-distance married couple (Vinay & Ririn).
 * Every "flirty" (18+ married-couple) prompt stays romantic, playful, tasteful, and
 * 100% pressure-free — either partner can skip anytime with zero guilt.
 */
export const BUILTIN_GAME_DECK: BuiltinGameCard[] = [
  // ── SWEET & SOFT · TRUTH ─────────────────────────────────────────────────
  {
    id: "st1",
    kind: "truth",
    level: "sweet",
    textId: "Momen vcall pagi mana yang paling bikin kamu senyum sendiri sampai sekarang?",
    textEn: "Which morning video call moment still makes you smile to yourself?",
  },
  {
    id: "st2",
    kind: "truth",
    level: "sweet",
    textId: "Hal kecil apa yang pernah aku lakukan yang diam-diam bikin hatimu merasa aman banget?",
    textEn: "What small thing have I done that quietly made your heart feel safest?",
  },
  {
    id: "st3",
    kind: "truth",
    level: "sweet",
    textId: "Kalau hari ini kita bisa langsung ketemu selama 1 jam aja, kamu mau kita ngapain dulu?",
    textEn: "If we could teleport together for just 1 hour today, what would you want to do first?",
  },
  {
    id: "st4",
    kind: "truth",
    level: "sweet",
    textId: "Lagu apa yang kalau keputar tiba-tiba langsung bikin kamu kangen aku?",
    textEn: "Which song instantly makes you miss me the second it starts playing?",
  },
  {
    id: "st5",
    kind: "truth",
    level: "sweet",
    textId: "Kebiasaan lucu aku apa yang menurutmu paling bikin salah tingkah?",
    textEn: "What silly habit of mine makes you laugh or blush the most?",
  },
  // ── SWEET & SOFT · DARE ──────────────────────────────────────────────────
  {
    id: "sd1",
    kind: "dare",
    level: "sweet",
    textId: "Kirim 1 selfie senyum paling santai sekarang ke Photo Booth / Galeri kita 💛",
    textEn: "Snap a relaxed smiling selfie right now and save it to our Photo Booth / Gallery 💛",
  },
  {
    id: "sd2",
    kind: "dare",
    level: "sweet",
    textId: "Rekam atau ucapkan voice note 10 detik: 'Makasih udah bertahan hari ini, sayang.'",
    textEn: "Say or send a 10-second voice note: 'Thank you for getting through today, sayang.'",
  },
  {
    id: "sd3",
    kind: "dare",
    level: "sweet",
    textId: "Tulis 3 hal yang paling kamu syukuri tentang pasanganmu hari ini di komentar Diary.",
    textEn: "Write 3 things you appreciate about your partner today as a comment on a diary note.",
  },
  {
    id: "sd4",
    kind: "dare",
    level: "sweet",
    textId: "Tatap kamera selama 15 detik sambil senyum manis — tanpa boleh ketawa duluan!",
    textEn: "Look at the camera for 15 seconds with a soft smile — don't laugh first!",
  },
  {
    id: "sd5",
    kind: "dare",
    level: "sweet",
    textId: "Kasih 1 judul lagu untuk kita putar bareng malam ini dan tambahkan ke Playlist Diary.",
    textEn: "Pick one song for us tonight and add it to our Diary Playlist.",
  },

  // ── DEEP & HONEST · TRUTH ────────────────────────────────────────────────
  {
    id: "dt1",
    kind: "truth",
    level: "deep",
    textId: "Kapan pertama kali kamu sadar bahwa kamu bisa benar-benar jujur tanpa takut dihakimi di depanku?",
    textEn: "When did you first realize you could be completely honest with me without fear of judgment?",
  },
  {
    id: "dt2",
    kind: "truth",
    level: "deep",
    textId: "Saat jarak terasa berat banget, kalimat seperti apa yang paling ingin kamu dengar dariku?",
    textEn: "On days when the distance feels heaviest, what words help you calm down the most?",
  },
  {
    id: "dt3",
    kind: "truth",
    level: "deep",
    textId: "Mimpi sederhana apa untuk rumah masa depan kita berdua yang paling bikin hatimu tenang?",
    textEn: "What simple vision of our future home together brings your heart the most peace?",
  },
  {
    id: "dt4",
    kind: "truth",
    level: "deep",
    textId: "Ada satu ketakutan kecil yang masih suka muncul kadang-kadang dan ingin kamu kita bicarain baik-baik?",
    textEn: "Is there one small worry that still pops up sometimes that you'd like us to talk through gently?",
  },
  {
    id: "dt5",
    kind: "truth",
    level: "deep",
    textId: "Hal apa yang paling kamu banggakan dari perjuangan kita selama ini?",
    textEn: "What are you proudest of about how we've shown up for each other so far?",
  },
  // ── DEEP & HONEST · DARE ─────────────────────────────────────────────────
  {
    id: "dd1",
    kind: "dare",
    level: "deep",
    textId: "Tulis 1 paragraf surat pendek di Diary tentang janji kecil yang mau kamu jaga lewat tindakan minggu ini.",
    textEn: "Write a short diary note naming one small promise you want to show through actions this week.",
  },
  {
    id: "dd2",
    kind: "dare",
    level: "deep",
    textId: "Sebutkan 1 tanggal atau rencana pertemuan impian kita dan simpan di pikiran — ceritain detail suasananya.",
    textEn: "Describe our dream first meetup in detail — the weather, the place, and the very first moment.",
  },
  {
    id: "dd3",
    kind: "dare",
    level: "deep",
    textId: "Ucapkan 'aku denger kamu, aku hargai batasanmu' dengan tulus sambil tatap mata pasangan di vcall.",
    textEn: "Tell your partner sincerely on call: 'I hear you, and I always respect your pace and boundaries.'",
  },
  {
    id: "dd4",
    kind: "dare",
    level: "deep",
    textId: "Buka bagian 'Buka Saat Kamu Butuh Tenang' dan ceritakan tab mana yang paling sering kamu butuhkan.",
    textEn: "Share which 'Open When You Need Calm' note you relate to most, and why.",
  },

  // ── FLIRTY & ROMANTIC (18+ MARRIED COUPLE · CONSENSUAL) · TRUTH ──────────
  {
    id: "ft1",
    kind: "truth",
    level: "flirty",
    textId: "Saat kita akhirnya ketemu nanti, pelukan pertama kita mau yang lembut dan lama atau langsung erat banget?",
    textEn: "When we finally meet, do you crave a slow gentle hold first or a tight pull-me-close hug?",
  },
  {
    id: "ft2",
    kind: "truth",
    level: "flirty",
    textId: "Bagian apa dari suara atau gaya bicara pasanganmu yang paling cepat bikin jantungmu deg-degan?",
    textEn: "What tone in your partner's voice makes your heart skip a beat fastest?",
  },
  {
    id: "ft3",
    kind: "truth",
    level: "flirty",
    textId: "Ciuman kencan rahasia kita di dekat pantai nanti — kamu bayangin suasananya waktu sunset atau malam?",
    textEn: "Our secret beach date kiss — do you picture it at golden sunset or under the stars?",
  },
  {
    id: "ft4",
    kind: "truth",
    level: "flirty",
    textId: "Pujian manis apa yang paling bikin kamu salah tingkah saat diucapin berdua aja di telepon malam?",
    textEn: "What kind of romantic whisper on a late-night call makes you blush instantly?",
  },
  {
    id: "ft5",
    kind: "truth",
    level: "flirty",
    textId: "Hal romantis (tapi tetap bikin nyaman) apa yang paling ingin kamu coba saat kencan menginap pertama kita?",
    textEn: "What romantic, cozy moment do you look forward to most on our very first quiet evening together?",
  },
  {
    id: "ft6",
    kind: "truth",
    level: "flirty",
    textId: "Kalau aku lagi duduk persis di sebelahmu sekarang sambil bisik pelan, kamu mau aku bilang apa?",
    textEn: "If I were sitting right next to you right now leaning in to whisper, what would you want to hear?",
  },
  {
    id: "ft7",
    kind: "truth",
    level: "flirty",
    textId: "Pakaian atau aroma apa dari pasanganmu yang diam-diam paling bikin kamu terpesona?",
    textEn: "What outfit or scent on your partner instantly turns your head?",
  },
  // ── FLIRTY & ROMANTIC (18+ MARRIED COUPLE · CONSENSUAL) · DARE ───────────
  {
    id: "fd1",
    kind: "dare",
    level: "flirty",
    textId: "Bisikkan panggilan sayang favoritmu ('Sayang' / 'Wifey' / 'Suamiku') sepelan & seromantis mungkin selama 5 detik.",
    textEn: "Whisper your favorite pet name as softly and romantically as you can on voice/call.",
  },
  {
    id: "fd2",
    kind: "dare",
    level: "flirty",
    textId: "Kirim 1 pesan rayuan manis 2 kalimat yang khusus buat bikin pasanganmu salah tingkah malam ini 💛",
    textEn: "Send a 2-sentence flirty message designed to make your partner smile and blush tonight 💛",
  },
  {
    id: "fd3",
    kind: "dare",
    level: "flirty",
    textId: "Tutup mata 10 detik, lalu ceritakan di mana kamu pengen dicium duluan saat akhirnya ketemu (kening, pipi, tangan, atau bibir).",
    textEn: "Close your eyes for 10 seconds, then share where you want your very first kiss when we meet (forehead, cheek, hand, or lips).",
  },
  {
    id: "fd4",
    kind: "dare",
    level: "flirty",
    textId: "Tahan kontak mata di video call selama 20 detik sambil bilang 1 hal yang paling bikin kamu jatuh cinta lagi dan lagi.",
    textEn: "Hold eye contact on video call for 20 seconds and say one thing that makes you fall for me all over again.",
  },
  {
    id: "fd5",
    kind: "dare",
    level: "flirty",
    textId: "Buat 1 foto 'pose kencan malam' paling manis di Photo Booth (boleh cuma siluet/tangan/senyum malu-malu — sesuai nyamannya kamu).",
    textEn: "Take a playful 'date-night' snap in the Photo Booth (smiling, shy pose, or silhouette — whatever feels comfortable!).",
  },
  {
    id: "fd6",
    kind: "dare",
    level: "flirty",
    textId: "Rencanakan 'malam kencan berdua' imajinasi (makan malam, musik, film, pelukan) — ceritakan dari awal sampai tidur.",
    textEn: "Describe our dream romantic evening in detail — dinner, soft music, movie, cuddles, right up until falling asleep.",
  },
  {
    id: "fd7",
    kind: "dare",
    level: "flirty",
    textId: "Kirim 1 voice note 'Good night, kiss from afar' dengan nada paling hangat yang pernah kamu ucapkan.",
    textEn: "Send a soft 'good night, kiss from afar' voice note in the warmest voice you have.",
  },
  // ── EXTRA LONG-DISTANCE & MARRIED COUPLE CARDS ───────────────────────────
  {
    id: "st6",
    kind: "truth",
    level: "sweet",
    textId: "Emoji apa yang kalau muncul dari pasanganmu langsung bikin mood kamu naik 100%?",
    textEn: "Which emoji from your partner instantly lifts your whole mood?",
  },
  {
    id: "st7",
    kind: "truth",
    level: "sweet",
    textId: "Kalau kita punya 1 hari tanpa kerja dan tanpa HP sama sekali, kita ngapain bareng?",
    textEn: "If we had one full day with zero work and zero phones, how would we spend it together?",
  },
  {
    id: "sd6",
    kind: "dare",
    level: "sweet",
    textId: "Lakukan 'peluk jauh' lewat kamera selama 10 detik sambil memejamkan mata bareng.",
    textEn: "Give a 'long-distance hug' to the camera for 10 seconds with both eyes closed together.",
  },
  {
    id: "sd7",
    kind: "dare",
    level: "sweet",
    textId: "Ceritakan 1 momen kocak atau salah tingkahku selama 20 detik tanpa berhenti!",
    textEn: "Talk for 20 seconds straight about the funniest or most flustered moment I ever had!",
  },
  {
    id: "dt6",
    kind: "truth",
    level: "deep",
    textId: "Saat kamu capek banget ngurus hari yang berat, dukungan bentuk apa yang paling bikin hatimu lega?",
    textEn: "After an exhausting day, what kind of support makes your shoulders relax the most?",
  },
  {
    id: "dt7",
    kind: "truth",
    level: "deep",
    textId: "Tradisi kecil tahunan apa yang paling ingin kita bangun setelah akhirnya tinggal satu atap?",
    textEn: "What small yearly tradition do you want us to start once we're finally under the same roof?",
  },
  {
    id: "dd5",
    kind: "dare",
    level: "deep",
    textId: "Tulis 1 kalimat doa/harapan buat kita berdua untuk bulan depan di Diary atau komentar.",
    textEn: "Write one short prayer or wish for the two of us for next month in our Diary.",
  },
  {
    id: "ft8",
    kind: "truth",
    level: "flirty",
    textId: "Kalau malam ini kita satu kasur dan nggak ada jarak, tanganmu mau di mana dulu — peluk pinggang, genggam tangan, atau elus rambut?",
    textEn: "If there were zero distance tonight and we were right beside each other, what would you reach for first — holding hands, pulling me close, or playing with my hair?",
  },
  {
    id: "ft9",
    kind: "truth",
    level: "flirty",
    textId: "Apa kode rahasia atau kalimat manis yang diam-diam langsung bikin kamu pengen di-manjain malam itu?",
    textEn: "What sweet secret phrase instantly puts you in a clingy, romantic mood?",
  },
  {
    id: "ft10",
    kind: "truth",
    level: "flirty",
    textId: "Pagi pertama kita bangun bareng nanti: mau pelukan lama sambil males-malesan 15 menit dulu atau langsung cium pagi?",
    textEn: "On our very first morning waking up together: 15 minutes of sleepy cuddles first, or an immediate good-morning kiss?",
  },
  {
    id: "fd8",
    kind: "dare",
    level: "flirty",
    textId: "Sebutkan 3 hal kecil yang bikin pasanganmu kelihatan paling memikat di matamu dalam 15 detik.",
    textEn: "Name 3 small things that make your partner irresistibly attractive to you within 15 seconds.",
  },
  {
    id: "fd9",
    kind: "dare",
    level: "flirty",
    textId: "Ganti nada bicaramu jadi super lembut dan goda pasanganmu untuk 'pulang cepat' ke pelukanmu malam ini.",
    textEn: "Drop into your softest voice and playfully tease your partner about wanting them in your arms tonight.",
  },
  {
    id: "fd10",
    kind: "dare",
    level: "flirty",
    textId: "Ucapkan 'I miss you, I want you close, sayang' sambil senyum pelan dan lihat reaksinya selama 10 detik!",
    textEn: "Look at the camera, smile slowly, and say 'I miss you, I want you close, sayang' — then watch their reaction for 10 seconds!",
  },
  {
    id: "fd11",
    kind: "dare",
    level: "flirty",
    textId: "Tulis 1 'voucher kencan' rahasia di catatan ronde ini (mis. pijat pundak 15 menit / pelukan tanpa batas) buat ditebus saat ketemu!",
    textEn: "Write a secret 'date voucher' in this round's note (e.g., 15-min shoulder massage or unlimited cuddles) to redeem when we meet!",
  },
  // ── JAPAN DREAM & FOODIE BONUS CARDS ─────────────────────────────────────
  {
    id: "st8",
    kind: "truth",
    level: "sweet",
    textId: "Kota mana di Jepang yang paling pertama ingin kamu datangi bareng aku, dan jajanan apa yang wajib kita coba di sana?",
    textEn: "Which city in Japan do you want to visit with me first, and what dish must we try there?",
  },
  {
    id: "st9",
    kind: "truth",
    level: "sweet",
    textId: "Kalau aku lagi suapin kamu 1 makanan baru sekarang, kamu pengen makanan Jepang, Indonesia, atau India?",
    textEn: "If I could feed you one new dish right now, would you pick Japanese, Indonesian, or Indian?",
  },
  {
    id: "sd8",
    kind: "dare",
    level: "sweet",
    textId: "Buka tab Japan & Food lalu tambahkan 1 makanan yang lagi pengen banget kamu coba bulan ini!",
    textEn: "Open our Japan & Food page and add 1 dish you're craving to try together!",
  },
  {
    id: "dt8",
    kind: "truth",
    level: "deep",
    textId: "Suasana malam di Jepang yang paling bikin kamu terharu kalau suatu hari benar-benar berdiri di sana bersamaku?",
    textEn: "What quiet evening scene in Japan do you dream of standing in beside me someday?",
  },
  {
    id: "ft11",
    kind: "truth",
    level: "flirty",
    textId: "Malam kencan di Kyoto sambil jalan pelan pakai jaket hangat — kamu mau aku rangkul bahumu atau genggam tanganmu di saku jaket?",
    textEn: "On a chilly evening walk in Kyoto — would you rather have my arm around your shoulder or hold hands inside my coat pocket?",
  },
  {
    id: "fd12",
    kind: "dare",
    level: "flirty",
    textId: "Klaim 1 voucher makanan di tab Japan & Food ('Aku traktir ini nanti pas ketemu!') dan kirim pesan manisnya!",
    textEn: "Claim 1 dish treat voucher on our Japan & Food page ('On me when we meet!') and tell your partner with a smile!",
  },
];
