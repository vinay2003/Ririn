export type CountryCode =
  | "ID"
  | "IN"
  | "JP"
  | "SG"
  | "MY"
  | "AE"
  | "US"
  | "GB"
  | "AU";

export type DeliveryCategory = "instant" | "food" | "gifts";
export type PaymentSupport = "intl_card_ok" | "mixed" | "local_preferred";

export interface DeliveryAppInfo {
  id: string;
  name: string;
  speedLabel: string;
  category: DeliveryCategory;
  payment: PaymentSupport;
  url: string;
  searchUrl?: (query: string) => string;
  taglineId: string;
  taglineEn: string;
  bestFor: string;
  accentHex: string;
}

export interface CountryDeliveryConfig {
  code: CountryCode;
  flag: string;
  nameEn: string;
  nameId: string;
  currency: string;
  apps: DeliveryAppInfo[];
}

const enc = (q: string) => encodeURIComponent(q.trim());

export const DELIVERY_COUNTRIES: CountryDeliveryConfig[] = [
  {
    code: "ID",
    flag: "🇮🇩",
    nameEn: "Indonesia",
    nameId: "Indonesia",
    currency: "IDR",
    apps: [
      {
        id: "id-astro",
        name: "Astro",
        speedLabel: "15 min",
        category: "instant",
        payment: "mixed",
        url: "https://www.astronauts.id/",
        taglineId: "Belanja kilat 15 menit (Jabodetabek). Kartu luar negeri kadang perlu dompet lokal.",
        taglineEn: "True 15-min dark-store delivery (Jabodetabek). Foreign cards can be hit-or-miss.",
        bestFor: "Snacks, desserts, drinks & daily treats",
        accentHex: "#7C3AED",
      },
      {
        id: "id-grab",
        name: "GrabMart / GrabFood",
        speedLabel: "25–45 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.grab.com/id/mart/",
        taglineId: "Paling ramah kartu Visa/Mastercard luar negeri dari India 💛",
        taglineEn: "Best for India → Indonesia! Smooth international Visa/Mastercard support 💛",
        bestFor: "Mart, boba, cakes, groceries & meals",
        accentHex: "#00B14F",
      },
      {
        id: "id-gojek",
        name: "GoMart / GoFood",
        speedLabel: "30–45 min",
        category: "food",
        payment: "intl_card_ok",
        url: "https://www.gojek.com/en-id/products/gomart",
        taglineId: "Mendukung kartu internasional (aktifkan 3DS/OTP bank ya).",
        taglineEn: "Supports international cards (ensure 3DS/OTP is active).",
        bestFor: "Local street food, coffee & minimarket",
        accentHex: "#00AA13",
      },
      {
        id: "id-alfagift",
        name: "Alfagift",
        speedLabel: "30–45 min",
        category: "instant",
        payment: "local_preferred",
        url: "https://alfagift.id/",
        taglineId: "Antar cepat dari toko Alfamart terdekat (utama QRIS / wallet lokal).",
        taglineEn: "Fast local Alfamart store delivery (QRIS / local wallets only).",
        bestFor: "Chocolates, milk, snacks & quick essentials",
        accentHex: "#E11D48",
      },
      {
        id: "id-tokopedia",
        name: "Tokopedia Instant",
        speedLabel: "Same Day",
        category: "gifts",
        payment: "mixed",
        url: "https://www.tokopedia.com/",
        searchUrl: (q) => `https://www.tokopedia.com/search?q=${enc(q)}`,
        taglineId: "Cocok buat buket bunga, skincare, boneka, atau kado manis.",
        taglineEn: "Great for bouquets, skincare, plushies & thoughtful gifts.",
        bestFor: "Same-day courier gifts & flowers",
        accentHex: "#16A34A",
      },
    ],
  },
  {
    code: "IN",
    flag: "🇮🇳",
    nameEn: "India",
    nameId: "India",
    currency: "INR",
    apps: [
      {
        id: "in-instamart",
        name: "Swiggy Instamart",
        speedLabel: "10 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.swiggy.com/instamart",
        taglineId: "Login nomor luar negeri & kartu kredit internasional resmi didukung 💛",
        taglineEn: "Official intl login (27+ countries) & foreign credit cards supported 💛",
        bestFor: "10-min snacks, chocolates, flowers & gifts",
        accentHex: "#FC8019",
      },
      {
        id: "in-swiggy",
        name: "Swiggy Food",
        speedLabel: "25–40 min",
        category: "food",
        payment: "intl_card_ok",
        url: "https://www.swiggy.com/",
        taglineId: "Paling gampang kirim makanan hangat dari Indonesia ke India.",
        taglineEn: "Easiest way to send hot meals from Indonesia to India.",
        bestFor: "Dinner surprises, chai, biryani & desserts",
        accentHex: "#EA580C",
      },
      {
        id: "in-blinkit",
        name: "Blinkit",
        speedLabel: "10 min",
        category: "instant",
        payment: "mixed",
        url: "https://blinkit.com/",
        searchUrl: (q) => `https://blinkit.com/s/?q=${enc(q)}`,
        taglineId: "Antar 10 menit super cepat (dukungan kartu luar bisa bervariasi).",
        taglineEn: "10-min delivery (foreign phone/card support varies by season).",
        bestFor: "Snacks, ice cream, tech cables & mini gifts",
        accentHex: "#CA8A04",
      },
      {
        id: "in-zepto",
        name: "Zepto",
        speedLabel: "10 min",
        category: "instant",
        payment: "local_preferred",
        url: "https://www.zeptonow.com/",
        taglineId: "Utama nomor India & pembayaran lokal (UPI/kartu India).",
        taglineEn: "Mainly Indian phone numbers & domestic payment methods.",
        bestFor: "Ultra-fast groceries & midnight cravings",
        accentHex: "#7E22CE",
      },
      {
        id: "in-fnp",
        name: "FNP (Ferns N Petals)",
        speedLabel: "Same Day",
        category: "gifts",
        payment: "intl_card_ok",
        url: "https://www.fnp.com/",
        taglineId: "Kirim kue, bunga & hamper dari luar negeri ke seluruh India.",
        taglineEn: "Cross-border cakes, roses & gift hampers across India.",
        bestFor: "Birthdays, anniversaries & surprise cakes",
        accentHex: "#BE123C",
      },
    ],
  },
  {
    code: "JP",
    flag: "🇯🇵",
    nameEn: "Japan",
    nameId: "Jepang",
    currency: "JPY",
    apps: [
      {
        id: "jp-ubereats",
        name: "Uber Eats Japan",
        speedLabel: "25–45 min",
        category: "food",
        payment: "intl_card_ok",
        url: "https://www.ubereats.com/jp-en",
        taglineId: "Ramah kartu internasional buat kejutan ramen atau matcha!",
        taglineEn: "International-card friendly for surprise ramen or matcha!",
        bestFor: "Cafes, sweets & konbini deliveries",
        accentHex: "#059669",
      },
      {
        id: "jp-wolt",
        name: "Wolt Japan",
        speedLabel: "30 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://wolt.com/en/jpn",
        taglineId: "Cepat untuk restoran lokal & kebutuhan harian di Jepang.",
        taglineEn: "Fast local eateries & everyday items across major cities.",
        bestFor: "Bakeries, groceries & warm meals",
        accentHex: "#0284C7",
      },
      {
        id: "jp-demaecan",
        name: "Demae-can",
        speedLabel: "30–50 min",
        category: "food",
        payment: "mixed",
        url: "https://demae-can.com/",
        taglineId: "Aplikasi pesan antar populer lokal Jepang.",
        taglineEn: "Classic local Japanese food delivery network.",
        bestFor: "Japanese comfort food & bento",
        accentHex: "#DC2626",
      },
    ],
  },
  {
    code: "SG",
    flag: "🇸🇬",
    nameEn: "Singapore",
    nameId: "Singapura",
    currency: "SGD",
    apps: [
      {
        id: "sg-grab",
        name: "GrabMart / Food",
        speedLabel: "25–45 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.grab.com/sg/mart/",
        taglineId: "Mudah pakai kartu internasional Visa/Mastercard.",
        taglineEn: "Easy international Visa/Mastercard checkout.",
        bestFor: "Groceries, bubble tea & meals",
        accentHex: "#00B14F",
      },
      {
        id: "sg-pandamart",
        name: "pandamart (foodpanda)",
        speedLabel: "20–30 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.foodpanda.sg/darkstore",
        taglineId: "Belanja cepat 24 jam lewat dark store foodpanda.",
        taglineEn: "24/7 quick grocery & snack delivery.",
        bestFor: "Snacks, desserts & essentials",
        accentHex: "#E11D48",
      },
    ],
  },
  {
    code: "MY",
    flag: "🇲🇾",
    nameEn: "Malaysia",
    nameId: "Malaysia",
    currency: "MYR",
    apps: [
      {
        id: "my-grab",
        name: "GrabMart / Food",
        speedLabel: "25–45 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.grab.com/my/mart/",
        taglineId: "Paling praktis dengan kartu luar negeri.",
        taglineEn: "Most convenient with foreign cards.",
        bestFor: "Halal food, snacks & convenience stores",
        accentHex: "#00B14F",
      },
      {
        id: "my-pandamart",
        name: "pandamart",
        speedLabel: "25–35 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.foodpanda.my/",
        taglineId: "Antar snack & bahan harian cepat di kota besar.",
        taglineEn: "Fast snacks & everyday gifts in major cities.",
        bestFor: "Snacks, drinks & desserts",
        accentHex: "#E11D48",
      },
    ],
  },
  {
    code: "AE",
    flag: "🇦🇪",
    nameEn: "UAE",
    nameId: "UEA",
    currency: "AED",
    apps: [
      {
        id: "ae-talabat",
        name: "talabat mart",
        speedLabel: "15–25 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.talabat.com/uae",
        taglineId: "Antar kilat & ramah kartu kredit internasional.",
        taglineEn: "Fast quick-commerce & intl card friendly.",
        bestFor: "Groceries, flowers & late-night treats",
        accentHex: "#EA580C",
      },
      {
        id: "ae-noon",
        name: "noon Minutes",
        speedLabel: "15 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://minutes.noon.com/",
        taglineId: "Pengiriman 15 menit super cepat.",
        taglineEn: "Ultra-fast 15-minute delivery.",
        bestFor: "Everyday gifts & chocolates",
        accentHex: "#CA8A04",
      },
    ],
  },
  {
    code: "GB",
    flag: "🇬🇧",
    nameEn: "United Kingdom",
    nameId: "Inggris",
    currency: "GBP",
    apps: [
      {
        id: "gb-deliveroo",
        name: "Deliveroo HOP",
        speedLabel: "15–25 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://deliveroo.co.uk/",
        taglineId: "Belanja cepat & makanan favorit di UK.",
        taglineEn: "Rapid groceries & restaurant surprises across the UK.",
        bestFor: "Desserts, flowers & cozy meals",
        accentHex: "#0D9488",
      },
      {
        id: "gb-gopuff",
        name: "Gopuff UK",
        speedLabel: "15–30 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.gopuff.com/en-gb",
        taglineId: "Camilan & kebutuhan kilat langsung ke pintu.",
        taglineEn: "Instant snacks & late-night cravings.",
        bestFor: "Snacks, drinks & ice cream",
        accentHex: "#0284C7",
      },
    ],
  },
  {
    code: "US",
    flag: "🇺🇸",
    nameEn: "United States",
    nameId: "Amerika Serikat",
    currency: "USD",
    apps: [
      {
        id: "us-gopuff",
        name: "Gopuff",
        speedLabel: "15–30 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.gopuff.com/",
        taglineId: "Antar kilat snack, es krim, dan kado kecil.",
        taglineEn: "Fast snacks, ice cream & small surprises.",
        bestFor: "Late-night treats & drinks",
        accentHex: "#0284C7",
      },
      {
        id: "us-doordash",
        name: "DoorDash DashMart",
        speedLabel: "25–40 min",
        category: "instant",
        payment: "intl_card_ok",
        url: "https://www.doordash.com/",
        taglineId: "Pilihan lengkap makanan, bunga & kartu ucapan.",
        taglineEn: "Wide choice of meals, flowers & gift cards.",
        bestFor: "Meals, coffee & bouquets",
        accentHex: "#DC2626",
      },
    ],
  },
  {
    code: "AU",
    flag: "🇦🇺",
    nameEn: "Australia",
    nameId: "Australia",
    currency: "AUD",
    apps: [
      {
        id: "au-ubereats",
        name: "Uber Eats Australia",
        speedLabel: "20–40 min",
        category: "food",
        payment: "intl_card_ok",
        url: "https://www.ubereats.com/au",
        taglineId: "Mudah kirim makanan & belanja cepat dengan kartu luar.",
        taglineEn: "Easy cross-border checkout with foreign cards.",
        bestFor: "Meals, bakery & grocery surprises",
        accentHex: "#059669",
      },
    ],
  },
];

export function getCountryDeliveryConfig(code?: string | null): CountryDeliveryConfig {
  const upper = (code ?? "").toUpperCase();
  return (
    DELIVERY_COUNTRIES.find((c) => c.code === upper) ?? DELIVERY_COUNTRIES[0]
  );
}

/**
 * Rough bounding-box country detector from partner's latest shared GPS coordinate.
 * Pure local math — zero external API calls.
 */
export function inferCountryFromCoords(
  lat: number,
  lng: number
): CountryCode | null {
  if (lat >= -11 && lat <= 6 && lng >= 95 && lng <= 141) {
    // Disambiguate Singapore / Peninsular Malaysia roughly
    if (lat >= 1.15 && lat <= 1.48 && lng >= 103.58 && lng <= 104.1) return "SG";
    if (lat >= 1.5 && lat <= 6.8 && lng >= 99.6 && lng <= 104.5) return "MY";
    return "ID";
  }
  if (lat >= 6 && lat <= 37 && lng >= 68 && lng <= 97.5) return "IN";
  if (lat >= 24 && lat <= 46 && lng >= 122 && lng <= 146) return "JP";
  if (lat >= 22 && lat <= 26.5 && lng >= 51 && lng <= 56.5) return "AE";
  if (lat >= 49.5 && lat <= 59 && lng >= -8 && lng <= 2) return "GB";
  if (lat >= 24 && lat <= 50 && lng >= -125 && lng <= -66) return "US";
  if (lat >= -44 && lat <= -10 && lng >= 112 && lng <= 154) return "AU";
  return null;
}

export const TREAT_STATUS_ORDER = [
  "planned",
  "ordered",
  "on_the_way",
  "delivered",
  "loved",
] as const;

export const QUICK_GIFT_IDEAS: Array<{
  emoji: string;
  labelId: string;
  labelEn: string;
  query: string;
}> = [
  { emoji: "🧋", labelId: "Boba / Kopi", labelEn: "Boba / Coffee", query: "iced latte boba" },
  { emoji: "🍫", labelId: "Cokelat", labelEn: "Chocolate", query: "chocolate" },
  { emoji: "💐", labelId: "Bunga", labelEn: "Flowers", query: "flowers bouquet" },
  { emoji: "🍰", labelId: "Kue Manis", labelEn: "Cake / Dessert", query: "cheesecake dessert" },
  { emoji: "🍜", labelId: "Ramen Hangat", labelEn: "Warm Ramen", query: "chicken ramen" },
  { emoji: "🧴", labelId: "Skincare", labelEn: "Skincare", query: "lip balm skincare" },
];
