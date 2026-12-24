"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, Link2 } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { GAME_CATALOG } from "@/lib/game-catalog";
import { sendRoomInvitePushAction } from "@/lib/actions/rooms";
import {
  GameFrame,
  RoomLobby,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
  type EnginePlayer,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";

export function LiveRoomLobbyView({
  code,
  gameSlug = "truth-or-dare",
}: {
  code: string;
  gameSlug?: string;
}) {
  const router = useRouter();
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const partnerKey = currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName =
    partnerKey === "ririn" ? profile.wifeName : profile.husbandName;

  const gameMeta =
    GAME_CATALOG.find((g) => g.slug === gameSlug) ?? GAME_CATALOG[0];

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [myReady, setMyReady] = useState(false);
  const [partnerReady, setPartnerReady] = useState(false);
  const [sendingPush, setSendingPush] = useState(false);

  const targetHref =
    gameMeta.href ?? `/play/${encodeURIComponent(gameMeta.slug)}`;

  const room = useGameRoom({
    channelKey: `room:${code}`,
    currentPerson,
    onEvent: (ev, data) => {
      if (ev === "ready" && typeof data.ready === "boolean") {
        setPartnerReady(data.ready);
      } else if (ev === "start") {
        router.push(targetHref);
      }
    },
  });

  const players: EnginePlayer[] = [
    {
      key: "vinay",
      name: profile.husbandName,
      avatar: avatars.vinay,
      online: currentPerson === "vinay" ? true : room.partnerOnline,
      ready: currentPerson === "vinay" ? myReady : partnerReady,
      score: 0,
    },
    {
      key: "ririn",
      name: profile.wifeName,
      avatar: avatars.ririn,
      online: currentPerson === "ririn" ? true : room.partnerOnline,
      ready: currentPerson === "ririn" ? myReady : partnerReady,
      score: 0,
    },
  ];

  const handleToggleReady = () => {
    const next = !myReady;
    setMyReady(next);
    room.sendEvent("ready", { ready: next });
  };

  const handleStart = () => {
    room.sendEvent("start");
    router.push(targetHref);
  };

  const handleCopyInviteLink = async () => {
    const url = `${window.location.origin}/play/room/${code}?game=${encodeURIComponent(gameMeta.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(isId ? "Link undangan disalin! 💛" : "Invite link copied! 💛");
    } catch {
      toast.error(isId ? "Gagal menyalin link." : "Could not copy link.");
    }
  };

  const handleSendPush = async () => {
    setSendingPush(true);
    const res = await sendRoomInvitePushAction(
      code,
      isId ? gameMeta.titleId : gameMeta.titleEn
    );
    setSendingPush(false);
    if (!res.configured) {
      toast.info(
        isId
          ? "Notif push belum aktif di server (tambahkan kunci VAPID)."
          : "Push alerts need VAPID keys configured — share the link instead!"
      );
      return;
    }
    if (res.sent > 0) {
      toast.success(
        isId ? `Undangan terkirim ke ${partnerName}! 🔔` : `Invite sent to ${partnerName}! 🔔`
      );
    } else {
      toast.info(
        isId
          ? `${partnerName} belum mengaktifkan notif di perangkatnya.`
          : `${partnerName} hasn't enabled alerts yet — share the invite link!`
      );
    }
  };

  return (
    <GameFrame
      title={isId ? `Lobby · ${code}` : `Room · ${code}`}
      emoji={gameMeta.emoji}
      subtitle={isId ? gameMeta.titleId : gameMeta.titleEn}
      rules={isId ? gameMeta.rulesId : gameMeta.rulesEn}
      partnerOnline={room.partnerOnline}
      partnerName={partnerName}
      soundEnabled={soundEnabled}
      onToggleSound={() => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        writeSoundPref(next);
      }}
      reactions={room.reactions}
      onSendReaction={room.sendReaction}
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <RoomLobby
          roomCode={code}
          gameTitle={isId ? gameMeta.titleId : gameMeta.titleEn}
          players={players}
          myKey={currentPerson}
          onToggleReady={handleToggleReady}
          onStart={handleStart}
        />

        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyInviteLink()}>
            <Link2 className="h-3.5 w-3.5" />
            {isId ? "Salin Link" : "Copy Invite Link"}
          </Button>
          <Button
            type="button"
            variant="soft"
            size="sm"
            disabled={sendingPush}
            onClick={() => void handleSendPush()}
          >
            <Bell className="h-3.5 w-3.5 text-amber-gold" />
            {isId ? `Panggil ${partnerName}` : `Ping ${partnerName}`}
          </Button>
        </div>

        <Link
          href="/play/rooms/new"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          {isId ? "Ganti game" : "Pick different game"}
        </Link>
      </div>
    </GameFrame>
  );
}
