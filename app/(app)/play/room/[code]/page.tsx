import { notFound } from "next/navigation";
import { isValidRoomCode, normalizeRoomCode } from "@/lib/game-rules/room-code";
import { LiveRoomLobbyView } from "@/components/game/hub/live-room-lobby-view";

export default async function RoomLobbyPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ game?: string }>;
}) {
  const { code } = await params;
  const sp = await searchParams;
  const normalized = normalizeRoomCode(code);
  if (!isValidRoomCode(normalized)) notFound();

  return <LiveRoomLobbyView code={normalized} gameSlug={sp.game} />;
}
