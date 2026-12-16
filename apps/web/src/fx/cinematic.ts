import type { Square } from "chess.js";
import type { MoveEvent } from "../chess/types";

export type CinematicMode = "sacrifice" | "knight";

export type CinematicState = {
  mode: CinematicMode;
  /** Transform-origin for board zoom (percent via squareToPercent). */
  focus: Square;
  /** Square lit by spotlight ring. */
  spot: Square;
};

/** First Ne2+ already shown — don't re-trigger later Ne2s. */
export type KnightCinematicGate = {
  used: boolean;
};

/**
 * Cinematic only on:
 * - first Black Ne2+
 * - queen capture (Bxb6)
 * Mate has no zoom (slow-mo handled elsewhere).
 */
export function cinematicAfterMove(
  event: MoveEvent,
  prev: CinematicState | null,
  knightGate: KnightCinematicGate,
): { next: CinematicState | null; holdMs: number | null } {
  if (event.isCheckmate) {
    return { next: null, holdMs: 0 };
  }

  const firstNe2 =
    !knightGate.used &&
    event.color === "b" &&
    event.piece === "n" &&
    event.to === "e2" &&
    event.isCheck;

  if (firstNe2) {
    knightGate.used = true;
    return {
      next: {
        mode: "knight",
        focus: event.to,
        spot: event.to,
      },
      holdMs: 2200,
    };
  }

  if (event.isCapture && event.captured === "q") {
    return {
      next: {
        mode: "sacrifice",
        focus: event.to,
        spot: event.to,
      },
      holdMs: 2800,
    };
  }

  // Keep previous framing until its timer ends
  if (prev?.mode === "sacrifice" || prev?.mode === "knight") {
    return { next: prev, holdMs: null };
  }

  return { next: null, holdMs: null };
}
