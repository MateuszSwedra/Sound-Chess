import type { Square } from "chess.js";
import { DISPLAY_FILES, DISPLAY_RANKS, FILES, RANKS } from "./types";

/** Map algebraic square → chess.js board[][] indices. */
export function squareToBoardIndex(square: Square) {
  const fileIndex = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIndex = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  return { fileIndex, rankIndex };
}

/** Pixel/percent position on the flipped display board (black at bottom). */
export function squareToPercent(square: Square) {
  const fileIndex = DISPLAY_FILES.indexOf(
    square[0] as (typeof DISPLAY_FILES)[number],
  );
  const rankIndex = DISPLAY_RANKS.indexOf(
    square[1] as (typeof DISPLAY_RANKS)[number],
  );
  return {
    left: ((fileIndex + 0.5) / 8) * 100,
    top: ((rankIndex + 0.5) / 8) * 100,
  };
}

export function findKingSquare(
  board: ({ type: string; color: string } | null)[][],
  color: "w" | "b",
): Square | null {
  for (let rankIndex = 0; rankIndex < 8; rankIndex += 1) {
    for (let fileIndex = 0; fileIndex < 8; fileIndex += 1) {
      const piece = board[rankIndex][fileIndex];
      if (piece?.type === "k" && piece.color === color) {
        return `${FILES[fileIndex]}${RANKS[rankIndex]}` as Square;
      }
    }
  }
  return null;
}
