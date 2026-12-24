export type PlayMode = "solo" | "local" | "online";

export type GameRoomStatus = "lobby" | "active" | "finished";

export interface EnginePlayer {
  key: "vinay" | "ririn";
  name: string;
  avatar?: string;
  online: boolean;
  ready: boolean;
  score: number;
}

export interface GameResultSummary {
  gameSlug: string;
  titleEn: string;
  titleId: string;
  winnerKey: "vinay" | "ririn" | "draw" | "coop";
  vinayScore: number;
  ririnScore: number;
  roundsPlayed: number;
  highlightNote?: string;
}

export interface FloatingReactionItem {
  id: number;
  emoji: string;
  imageUrl?: string;
  left: number;
}
