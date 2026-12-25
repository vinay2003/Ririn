import Link from "next/link";
import { BookOpen } from "lucide-react";
import { getServerLanguage } from "@/lib/i18n/server";
import { YellowHeartSvg } from "@/components/illustrations";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  const lang = await getServerLanguage();
  const isId = lang === "id";
  const isTl = lang === "tl";

  return (
    <div className="desk-surface flex min-h-[100dvh] items-center justify-center p-4">
      <div className="paper-dotted w-full max-w-md rounded-3xl border border-border p-8 text-center paper-shadow">
        <YellowHeartSvg className="mx-auto mb-3 h-9 w-9" />
        <p className="font-hand text-3xl text-primary">404</p>
        <h1 className="mt-1 font-serif text-2xl font-semibold text-foreground">
          {isId
            ? "Halaman tidak ditemukan"
            : isTl
            ? "Hindi makita ang pahina"
            : "Page not found"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {isId
            ? "Halaman diary ini mungkin sudah dipindah. Yuk kembali ke halaman utama kita 💛"
            : isTl
            ? "Maaaring nailipat na ang pahinang ito. Balik muna tayo sa ating tahanan 💛"
            : "This page may have been moved. Let's head back to our home corner 💛"}
        </p>
        <Button asChild className="mt-6">
          <Link href="/">
            <BookOpen className="h-4 w-4" />
            {isId
              ? "Kembali ke Diary"
              : isTl
              ? "Bumalik sa Diary"
              : "Back to Diary"}
          </Link>
        </Button>
      </div>
    </div>
  );
}
