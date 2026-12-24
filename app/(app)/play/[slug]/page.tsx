import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GameLauncher } from "@/components/game/games/game-launcher";

const PLAYABLE_SLUGS = new Set([
  "would-you-rather",
  "this-or-that",
  "most-likely-to",
  "spin-love-wheel",
  "never-have-i-ever",
  "love-quiz",
  "memory-match",
  "tic-tac-toe",
  "connect-four",
  "rock-paper-scissors",
  "reaction-speed",
  "number-guess-battle",
  "draw-and-guess",
  "complete-my-sentence",
  "emoji-love-story",
  "guess-the-movie",
  "rapid-fire",
  "know-your-partner",
  "guess-my-answer",
  "compatibility-challenge",
  "word-association",
  "virtual-date-night",
  "daily-couple-challenge",
]);

export default async function DynamicGamePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (slug === "truth-or-dare") {
    redirect("/play/truth-or-dare");
  }

  if (!PLAYABLE_SLUGS.has(slug)) {
    notFound();
  }

  let galleryPhotos: Array<{ id: string; url: string; caption?: string }> = [];

  if (slug === "memory-match") {
    try {
      const supabase = await createClient();
      const { data: rows } = await supabase
        .from("photos")
        .select("id, storage_path, caption")
        .order("created_at", { ascending: false })
        .limit(12);

      if (rows && rows.length > 0) {
        const paths = rows.map((r) => r.storage_path).filter(Boolean);
        const { data: signed } = await supabase.storage
          .from("memories")
          .createSignedUrls(paths, 60 * 60);
        const urlMap = new Map<string, string>();
        for (const item of signed ?? []) {
          if (item.path && item.signedUrl) urlMap.set(item.path, item.signedUrl);
        }
        galleryPhotos = rows
          .map((r) => ({
            id: r.id,
            url: urlMap.get(r.storage_path) ?? "",
            caption: r.caption ?? "",
          }))
          .filter((p) => Boolean(p.url));
      }
    } catch {
      galleryPhotos = [];
    }
  }

  return <GameLauncher slug={slug} galleryPhotos={galleryPhotos} />;
}
