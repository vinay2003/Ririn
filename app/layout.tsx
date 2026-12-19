import type { Metadata, Viewport } from "next";
import { Caveat, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { getServerLanguage } from "@/lib/i18n/server";
import { LanguageProvider } from "@/lib/i18n/context";
import { ThemeProvider } from "@/components/theme-context";
import { PwaRegister } from "@/components/pwa-register";
import { Toaster } from "@/components/ui/sonner";
import { SpeedInsights } from "@vercel/speed-insights/next";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair-display",
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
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
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Untuk Ririn, Istriku Tersayang 💛",
  description:
    "A warm, safe, private digital keepsake diary created by Vinay for his beloved wife, Ririn.",
  applicationName: "Untuk Ririn",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Untuk Ririn",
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
};

const themeInitScript = `
(function(){
  try {
    var m = localStorage.getItem('ririn_theme_mode') || 'light';
    var p = localStorage.getItem('ririn_theme_palette') || 'amber';
    document.documentElement.dataset.mode = m;
    document.documentElement.dataset.theme = p;
    if (m === 'dark') document.documentElement.classList.add('dark');
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialLang = await getServerLanguage();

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
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground font-sans antialiased transition-colors duration-300">
        <ThemeProvider>
          <LanguageProvider initialLang={initialLang}>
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
