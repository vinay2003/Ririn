import { describe, expect, it } from "vitest";
import {
  checkC4Winner,
  checkTttWinner,
  createC4Board,
  dropC4Disc,
  evaluateNumberGuess,
  isHumanReactionMs,
  pickTttBotMove,
  resolveRps,
} from "@/lib/game-rules/board-games";

describe("tic tac toe rules", () => {
  it("detects row, diagonal wins, and draws", () => {
    expect(
      checkTttWinner(["vinay", "vinay", "vinay", null, "ririn", null, null, null, null]).winner
    ).toBe("vinay");
    expect(
      checkTttWinner(["ririn", null, null, null, "ririn", null, null, null, "ririn"]).winner
    ).toBe("ririn");
    expect(
      checkTttWinner([
        "vinay", "ririn", "vinay",
        "vinay", "ririn", "ririn",
        "ririn", "vinay", "vinay",
      ]).winner
    ).toBe("draw");
  });

  it("smart bot blocks opponent win", () => {
    const move = pickTttBotMove(
      ["vinay", "vinay", null, null, "ririn", null, null, null, null],
      "ririn"
    );
    expect(move).toBe(2);
  });
});

describe("connect four rules", () => {
  it("drops discs with gravity and detects 4-in-a-row", () => {
    let board = createC4Board();
    for (let i = 0; i < 4; i += 1) {
      const res = dropC4Disc(board, i, "vinay");
      expect(res).not.toBeNull();
      board = res!.board;
    }
    const win = checkC4Winner(board);
    expect(win.winner).toBe("vinay");
    expect(win.cells).toHaveLength(4);
  });
});

describe("rps, number guess & reaction rules", () => {
  it("resolves RPS accurately", () => {
    expect(resolveRps("rock", "scissors")).toBe("a");
    expect(resolveRps("rock", "paper")).toBe("b");
    expect(resolveRps("paper", "paper")).toBe("draw");
  });

  it("evaluates number guess hints cleanly", () => {
    expect(evaluateNumberGuess(50, 50)).toBe("exact");
    expect(evaluateNumberGuess(50, 47)).toBe("hot_higher");
    expect(evaluateNumberGuess(50, 20)).toBe("higher");
    expect(evaluateNumberGuess(50, 53)).toBe("hot_lower");
  });

  it("enforces reaction speed anti-cheat floor", () => {
    expect(isHumanReactionMs(1)).toBe(false);
    expect(isHumanReactionMs(245)).toBe(true);
    expect(isHumanReactionMs(25000)).toBe(false);
  });
});
