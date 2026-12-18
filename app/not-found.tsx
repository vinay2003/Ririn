import Link from "next/link";
import { BookOpen } from "lucide-react";
import { YellowHeartSvg } from "@/components/illustrations";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="desk-surface flex min-h-[100dvh] items-center justify-center p-4">
      <div className="paper-dotted w-full max-w-md rounded-3xl border border-border p-8 text-center paper-shadow">
        <YellowHeartSvg className="mx-auto mb-3 h-9 w-9" />
        <p className="font-hand text-3xl text-amber-gold">404</p>
        <h1 className="mt-1 font-serif text-2xl font-semibold text-foreground">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Halaman diary ini mungkin sudah dipindah. Yuk kembali ke halaman utama kita 💛
        </p>
        <Button asChild className="mt-6">
          <Link href="/">
            <BookOpen className="h-4 w-4" />
            Kembali ke Diary
          </Link>
        </Button>
      </div>
    </div>
  );
}
