export type PlayerMark = "vinay" | "ririn";

// ── TIC TAC TOE (3x3) ───────────────────────────────────────────────────────
export type TttCell = PlayerMark | null;
export const TTT_WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function checkTttWinner(board: TttCell[]): {
  winner: PlayerMark | "draw" | null;
  line: [number, number, number] | null;
} {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: "draw", line: null };
  }
  return { winner: null, line: null };
}

export function pickTttBotMove(board: TttCell[], botMark: PlayerMark = "ririn"): number {
  const opp: PlayerMark = botMark === "vinay" ? "ririn" : "vinay";
  const empty = board
    .map((c, i) => (c === null ? i : -1))
    .filter((i) => i >= 0);
  if (empty.length === 0) return -1;

  // 1. Win if possible
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = botMark;
    if (checkTttWinner(copy).winner === botMark) return idx;
  }
  // 2. Block opponent win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = opp;
    if (checkTttWinner(copy).winner === opp) return idx;
  }
  // 3. Center, corners, then random
  if (board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

// ── CONNECT FOUR (7 cols x 6 rows) ──────────────────────────────────────────
export const C4_COLS = 7;
export const C4_ROWS = 6;
export type C4Cell = PlayerMark | null;

export function createC4Board(): C4Cell[][] {
  return Array.from({ length: C4_ROWS }, () =>
    Array.from({ length: C4_COLS }, () => null)
  );
}

export function dropC4Disc(
  board: C4Cell[][],
  col: number,
  player: PlayerMark
): { board: C4Cell[][]; row: number } | null {
  if (col < 0 || col >= C4_COLS) return null;
  for (let r = C4_ROWS - 1; r >= 0; r -= 1) {
    if (board[r][col] === null) {
      const next = board.map((row) => [...row]);
      next[r][col] = player;
      return { board: next, row: r };
    }
  }
  return null;
}

export function checkC4Winner(board: C4Cell[][]): {
  winner: PlayerMark | "draw" | null;
  cells: Array<[number, number]>;
} {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ] as const;

  for (let r = 0; r < C4_ROWS; r += 1) {
    for (let c = 0; c < C4_COLS; c += 1) {
      const mark = board[r][c];
      if (!mark) continue;
      for (const [dr, dc] of dirs) {
        const line: Array<[number, number]> = [[r, c]];
        for (let step = 1; step < 4; step += 1) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (
            nr < 0 ||
            nr >= C4_ROWS ||
            nc < 0 ||
            nc >= C4_COLS ||
            board[nr][nc] !== mark
          ) {
            break;
          }
          line.push([nr, nc]);
        }
        if (line.length === 4) {
          return { winner: mark, cells: line };
        }
      }
    }
  }

  const isFull = board[0].every((cell) => cell !== null);
  return { winner: isFull ? "draw" : null, cells: [] };
}

export function pickC4BotCol(board: C4Cell[][], botMark: PlayerMark = "ririn"): number {
  const opp: PlayerMark = botMark === "vinay" ? "ririn" : "vinay";
  const validCols = Array.from({ length: C4_COLS }, (_, c) => c).filter(
    (c) => board[0][c] === null
  );
  if (validCols.length === 0) return -1;

  for (const c of validCols) {
    const res = dropC4Disc(board, c, botMark);
    if (res && checkC4Winner(res.board).winner === botMark) return c;
  }
  for (const c of validCols) {
    const res = dropC4Disc(board, c, opp);
    if (res && checkC4Winner(res.board).winner === opp) return c;
  }
  const preferred = [3, 2, 4, 1, 5, 0, 6].filter((c) => validCols.includes(c));
  return preferred[0] ?? validCols[0];
}

// ── ROCK PAPER SCISSORS ─────────────────────────────────────────────────────
export type RpsMove = "rock" | "paper" | "scissors";

export function resolveRps(
  a: RpsMove,
  b: RpsMove
): "a" | "b" | "draw" {
  if (a === b) return "draw";
  if (
    (a === "rock" && b === "scissors") ||
    (a === "paper" && b === "rock") ||
    (a === "scissors" && b === "paper")
  ) {
    return "a";
  }
  return "b";
}

// ── NUMBER GUESS BATTLE ─────────────────────────────────────────────────────
export type GuessHint = "higher" | "lower" | "hot_higher" | "hot_lower" | "exact";

export function evaluateNumberGuess(secret: number, guess: number): GuessHint {
  if (guess === secret) return "exact";
  const diff = Math.abs(secret - guess);
  if (guess < secret) return diff <= 5 ? "hot_higher" : "higher";
  return diff <= 5 ? "hot_lower" : "lower";
}

export function pickSecureInt(min: number, maxInclusive: number): number {
  const span = Math.max(1, maxInclusive - min + 1);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return min + (arr[0] % span);
  }
  return min + (Date.now() % span);
}

// ── REACTION SPEED SANITY FLOOR ─────────────────────────────────────────────
export function isHumanReactionMs(ms: number): boolean {
  return Number.isFinite(ms) && ms >= 80 && ms <= 10_000;
}
