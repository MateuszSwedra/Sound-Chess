import type { CSSProperties } from "react";
import type { Color, Piece, PieceSymbol, Square } from "chess.js";
import {
  DISPLAY_FILES,
  DISPLAY_RANKS,
  PIECE_GLYPHS,
  type PieceKey,
  type PendingPromotion,
} from "./types";
import { squareToBoardIndex, squareToPercent } from "./geometry";
import { NoteParticles, type NoteBurst } from "../fx/NoteParticles";

export type FlyingPiece = {
  id: number;
  from: Square;
  to: Square;
  color: Color;
  piece: PieceSymbol;
  /** Slow-mo flight (mating move). */
  slow?: boolean;
};

type Props = {
  board: (Piece | null)[][];
  selected: Square | null;
  legalTargets: Set<Square>;
  lastMove: { from: Square; to: Square } | null;
  pendingPromotion: PendingPromotion | null;
  noteBursts: NoteBurst[];
  boardFlash: null | "capture" | "check" | "mate";
  flying: FlyingPiece | null;
  spotlight: Square | null;
  interactive?: boolean;
  onSquareClick: (square: Square) => void;
  onPromote: (piece: "q" | "r" | "b" | "n") => void;
  onCancelPromotion: () => void;
};

function isLightSquare(fileIndex: number, rankIndex: number) {
  return (fileIndex + rankIndex) % 2 === 0;
}

function glyphFor(piece: Piece) {
  return PIECE_GLYPHS[`${piece.color}${piece.type}` as PieceKey];
}

function promotionChoices(color: Color) {
  const pieces = ["q", "r", "b", "n"] as const;
  return pieces.map((type) => ({
    type,
    glyph: PIECE_GLYPHS[`${color}${type}` as PieceKey],
  }));
}

export function Board({
  board,
  selected,
  legalTargets,
  lastMove,
  pendingPromotion,
  noteBursts,
  boardFlash,
  flying,
  spotlight,
  interactive = true,
  onSquareClick,
  onPromote,
  onCancelPromotion,
}: Props) {
  const flightFrom = flying ? squareToPercent(flying.from) : null;
  const flightTo = flying ? squareToPercent(flying.to) : null;

  return (
    <div className="board-stage">
      <div
        className={[
          "board",
          boardFlash ? `board--flash-${boardFlash}` : "",
          spotlight ? "board--spotlight" : "",
          interactive ? "" : "board--replay",
        ]
          .filter(Boolean)
          .join(" ")}
        role="grid"
        aria-label="Szachownica"
      >
        {DISPLAY_RANKS.map((rank, rankIndex) =>
          DISPLAY_FILES.map((file, fileIndex) => {
            const square = `${file}${rank}` as Square;
            const { fileIndex: bf, rankIndex: br } = squareToBoardIndex(square);
            const piece = board[br][bf];
            const light = isLightSquare(fileIndex, rankIndex);
            const isSelected = selected === square;
            const isLegal = legalTargets.has(square);
            const isLast =
              lastMove?.from === square || lastMove?.to === square;
            const showCaptureHint = isLegal && Boolean(piece);
            const isSpotlight = spotlight === square;
            const hideForFlight = Boolean(flying && flying.to === square);

            return (
              <button
                key={square}
                type="button"
                tabIndex={interactive ? 0 : -1}
                disabled={!interactive}
                className={[
                  "square",
                  light ? "square--light" : "square--dark",
                  isSelected ? "square--selected" : "",
                  isLegal ? "square--legal" : "",
                  isLast ? "square--last" : "",
                  showCaptureHint ? "square--capture" : "",
                  isSpotlight ? "square--spotlight" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => {
                  if (interactive) onSquareClick(square);
                }}
                aria-label={
                  piece
                    ? `${square}, ${piece.color === "w" ? "biały" : "czarny"} ${piece.type}`
                    : square
                }
              >
                {isLegal && !piece ? <span className="legal-dot" /> : null}
                {piece && !hideForFlight ? (
                  <span
                    className={`piece piece--${piece.color}`}
                    data-piece={`${piece.color}${piece.type}`}
                  >
                    {glyphFor(piece)}
                  </span>
                ) : null}
              </button>
            );
          }),
        )}

        {flying && flightFrom && flightTo ? (
          <span
            key={flying.id}
            className={[
              "piece",
              "piece--flying",
              flying.slow ? "piece--flying-slow" : "",
              `piece--${flying.color}`,
            ]
              .filter(Boolean)
              .join(" ")}
            style={
              {
                "--from-x": `${flightFrom.left}%`,
                "--from-y": `${flightFrom.top}%`,
                "--to-x": `${flightTo.left}%`,
                "--to-y": `${flightTo.top}%`,
              } as CSSProperties
            }
          >
            {PIECE_GLYPHS[`${flying.color}${flying.piece}` as PieceKey]}
          </span>
        ) : null}

        <NoteParticles bursts={noteBursts} />

        {pendingPromotion ? (
          <div className="promotion-overlay" role="dialog" aria-modal="true">
            <div className="promotion-card">
              <p>Promocja</p>
              <div className="promotion-choices">
                {promotionChoices(pendingPromotion.color).map((choice) => (
                  <button
                    key={choice.type}
                    type="button"
                    className="promotion-btn"
                    onClick={() => onPromote(choice.type)}
                  >
                    {choice.glyph}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="ghost-btn"
                onClick={onCancelPromotion}
              >
                Anuluj
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
