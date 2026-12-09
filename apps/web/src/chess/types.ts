import type { Color, PieceSymbol, Square } from "chess.js";

export type PieceKey = `${Color}${PieceSymbol}`;

export type GameStatus =
  | "playing"
  | "check"
  | "checkmate"
  | "stalemate"
  | "draw";

export type MoveEvent = {
  from: Square;
  to: Square;
  piece: PieceSymbol;
  color: Color;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  isCapture: boolean;
  isCastle: boolean;
  isPromotion: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
  san: string;
  /** 0-based index in the PGN script. */
  scriptIndex: number;
};

export type PendingPromotion = {
  from: Square;
  to: Square;
  color: Color;
};

/** Canonical chess.js order (rank 8 → 1, file a → h). */
export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
export const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

/** Black at the bottom — board rotated 180°. */
export const DISPLAY_FILES = ["h", "g", "f", "e", "d", "c", "b", "a"] as const;
export const DISPLAY_RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

export const PIECE_GLYPHS: Record<PieceKey, string> = {
  wk: "♔",
  wq: "♕",
  wr: "♖",
  wb: "♗",
  wn: "♘",
  wp: "♙",
  bk: "♚",
  bq: "♛",
  br: "♜",
  bb: "♝",
  bn: "♞",
  bp: "♟",
};
