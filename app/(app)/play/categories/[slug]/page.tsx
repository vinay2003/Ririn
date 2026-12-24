import { notFound } from "next/navigation";
import {
  filterGameCatalog,
  getCategoryMeta,
  type GameCategorySlug,
} from "@/lib/game-catalog";
import { CategoryGamesView } from "@/components/game/hub/category-games-view";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const meta = getCategoryMeta(slug);
  if (!meta) notFound();

  const games = filterGameCatalog({ category: slug as GameCategorySlug });
  return <CategoryGamesView slug={meta.slug} games={games} />;
}
