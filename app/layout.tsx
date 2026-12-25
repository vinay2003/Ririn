import type { Metadata, Viewport } from "next";
import { Caveat, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { getServerLanguage } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n";
import { LanguageProvider } from "@/lib/i18n/context";
import { ThemeProvider } from "@/components/theme-context";
import { PwaRegister } from "@/components/pwa-register";
import { Toaster } from "@/components/ui/sonner";
import { SpeedInsights } from "@vercel/speed-insights/next";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair-display",
  weight: ["400", "600", "700"],
  style: ["normal"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  weight: ["400"],
  preload: false,
  display: "swap",
});

const supabaseOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
      : null;
  } catch {
    return null;
  }
})();

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Our Little Space 💛",
  description:
    "A warm, safe, private digital keepsake diary and games space for couples.",
  applicationName: "Our Little Space",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Our Little Space",
  },
  formatDetection: {
    telephone: false,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#F3ECE2",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

const themeInitScript = `
(function(){
  try {
    var m = localStorage.getItem('ririn_theme_mode') || 'light';
    var p = localStorage.getItem('ririn_theme_palette') || 'amber';
    var mode = m === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.mode = mode;
    if (mode === 'dark') document.documentElement.classList.add('dark');
    var bgByPalette = {
      amber: { light: '#f3ece2', dark: '#1b1613' },
      rose: { light: '#f5ecee', dark: '#1d1618' },
      sakura: { light: '#f9eef1', dark: '#1d1518' },
      sage: { light: '#edf1ec', dark: '#161b17' },
      lavender: { light: '#f0edf5', dark: '#18161e' }
    };
    var setMeta = function(hex){
      var meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
      meta.content = hex;
    };
    if (p.indexOf('custom_') === 0) {
      var list = JSON.parse(localStorage.getItem('ririn_custom_themes') || '[]');
      var ct = list.find(function(x){ return x && x.id === p; });
      if (ct) {
        document.documentElement.dataset.theme = 'custom';
        var tones = {
          ivory: { light:['#f3ece2','#ede4d7','#fcf9f4','#f7f0e5','#f6ede2','#e2d5c4'], dark:['#1b1613','#221b17','#2a221d','#332923','#332923','#43372f'] },
          blush: { light:['#f5ecee','#eee2e5','#fdf9fa','#f7eef0','#f5eaed','#e4d4d8'], dark:['#1d1618','#251c1f','#2c2225','#362a2e','#362a2e','#49383d'] },
          linen: { light:['#edf1ec','#e3e9e2','#f9fbf9','#eef3ed','#ecf1eb','#d4ddd3'], dark:['#161b17','#1c231e','#232b25','#2b352d','#2b352d','#39453c'] },
          mist:  { light:['#eff0f6','#e4e6f0','#fafafe','#eff1f8','#eceef6','#d4d7e6'], dark:['#151721','#1b1e2b','#232736','#2c3144','#2c3144','#3d445c'] }
        };
        var t = (tones[ct.paperTone] || tones.ivory)[mode];
        var s = document.documentElement.style;
        s.setProperty('--background', t[0]); s.setProperty('--sidebar', t[1]);
        s.setProperty('--paper', t[2]); s.setProperty('--paper-cream', t[3]);
        s.setProperty('--card', t[4]); s.setProperty('--border', t[5]);
        s.setProperty('--primary', ct.accent); s.setProperty('--ring', ct.accent);
        setMeta(t[0]);
        return;
      }
    }
    document.documentElement.dataset.theme = p;
    setMeta((bgByPalette[p] || bgByPalette.amber)[mode]);
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialLang = await getServerLanguage();
  const initialDict = getDictionary(initialLang);

  return (
    <html
      lang={initialLang}
      data-mode="light"
      data-theme="amber"
      data-scroll-behavior="smooth"
      className={`${playfairDisplay.variable} ${plusJakartaSans.variable} ${caveat.variable}`}
      suppressHydrationWarning
    >
      <head>
        {supabaseOrigin && (
          <>
            <link rel="preconnect" href={supabaseOrigin} crossOrigin="" />
            <link rel="dns-prefetch" href={supabaseOrigin} />
          </>
        )}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground font-sans antialiased transition-colors duration-300">
        <ThemeProvider>
          <LanguageProvider initialLang={initialLang} initialDict={initialDict}>
            {children}
            <Toaster />
            <PwaRegister />
            <SpeedInsights />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
