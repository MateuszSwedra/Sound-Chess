import { useCallback, useRef, useState, type CSSProperties } from "react";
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
import {
  BoardArrows,
  toggleArrow,
  type BoardArrow,
} from "./BoardArrows";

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

function squareFromPoint(
  boardEl: HTMLElement,
  clientX: number,
  clientY: number,
): Square | null {
  const rect = boardEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  const fileIndex = Math.min(7, Math.max(0, Math.floor(x * 8)));
  const rankIndex = Math.min(7, Math.max(0, Math.floor(y * 8)));
  return `${DISPLAY_FILES[fileIndex]}${DISPLAY_RANKS[rankIndex]}` as Square;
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
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ from: Square; moved: boolean } | null>(null);
  const [arrows, setArrows] = useState<BoardArrow[]>([]);
  const [draft, setDraft] = useState<BoardArrow | null>(null);
  const [highlights, setHighlights] = useState<Set<Square>>(() => new Set());

  const flightFrom = flying ? squareToPercent(flying.from) : null;
  const flightTo = flying ? squareToPercent(flying.to) : null;

  /** Chess.com-style arrows / highlights in show/replay mode. */
  const arrowsEnabled = !interactive;

  const resolveSquare = useCallback((clientX: number, clientY: number) => {
    const el = boardRef.current;
    if (!el) return null;
    return squareFromPoint(el, clientX, clientY);
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!arrowsEnabled) return;

      // Left click → clear arrows + highlights
      if (event.button === 0) {
        setArrows([]);
        setHighlights(new Set());
        setDraft(null);
        dragRef.current = null;
        return;
      }

      // Right button → highlight (click) or arrow (drag)
      if (event.button !== 2) return;
      const sq = resolveSquare(event.clientX, event.clientY);
      if (!sq) return;
      event.preventDefault();
      dragRef.current = { from: sq, moved: false };
      setDraft({ from: sq, to: sq });
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [arrowsEnabled, resolveSquare],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      const sq = resolveSquare(event.clientX, event.clientY);
      if (!sq) return;
      if (sq !== drag.from) drag.moved = true;
      setDraft({ from: drag.from, to: sq });
    },
    [resolveSquare],
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;

      const sq =
        resolveSquare(event.clientX, event.clientY) ?? draft?.to ?? drag.from;
      setDraft(null);

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }

      // Right-click without drag → toggle square highlight
      if (!drag.moved || sq === drag.from) {
        setHighlights((prev) => {
          const next = new Set(prev);
          if (next.has(drag.from)) next.delete(drag.from);
          else next.add(drag.from);
          return next;
        });
        return;
      }

      setArrows((prev) => toggleArrow(prev, { from: drag.from, to: sq }));
    },
    [draft?.to, resolveSquare],
  );

  const onPointerCancel = useCallback(() => {
    dragRef.current = null;
    setDraft(null);
  }, []);

  const onContextMenu = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (arrowsEnabled) event.preventDefault();
    },
    [arrowsEnabled],
  );

  return (
    <div className="board-stage">
      <div
        ref={boardRef}
        className={[
          "board",
          boardFlash ? `board--flash-${boardFlash}` : "",
          spotlight ? "board--spotlight" : "",
          interactive ? "" : "board--replay",
          arrowsEnabled ? "board--arrows" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        role="grid"
        aria-label="Szachownica"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={onContextMenu}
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
            const showFileCoord = rankIndex === DISPLAY_RANKS.length - 1;
            const showRankCoord = fileIndex === 0;
            const isHighlighted = highlights.has(square);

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
                  isHighlighted ? "square--highlight" : "",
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
                {showRankCoord ? (
                  <span className="coord coord--rank" aria-hidden>
                    {rank}
                  </span>
                ) : null}
                {showFileCoord ? (
                  <span className="coord coord--file" aria-hidden>
                    {file}
                  </span>
                ) : null}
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
        {arrowsEnabled ? <BoardArrows arrows={arrows} draft={draft} /> : null}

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
