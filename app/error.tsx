"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { YellowHeartSvg } from "@/components/illustrations";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="desk-surface flex min-h-[100dvh] items-center justify-center p-4">
      <div className="paper-ruled w-full max-w-md rounded-3xl border border-border p-8 text-center paper-shadow">
        <YellowHeartSvg className="mx-auto mb-3 h-9 w-9" />
        <h1 className="font-serif text-2xl font-semibold text-foreground">
          Sebentar ya, sayang...
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Halaman ini sempat tersendat. Coba muat ulang pelan-pelan ya 💛
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={reset}>
            <RefreshCw className="h-4 w-4" />
            Coba Lagi
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Kembali ke Diary</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
