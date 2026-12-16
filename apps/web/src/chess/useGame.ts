import { useCallback, useMemo, useRef, useState } from "react";
import { Chess, type Move, type Square } from "chess.js";
import type { GameStatus, MoveEvent } from "./types";
import pgnText from "./game.pgn?raw";

/** Sound fires this many ms before the board / FX update. */
export const AUDIO_LEAD_MS = 140;
/** Extra lead before the mating move lands on the board. */
export const MATE_AUDIO_LEAD_MS = 420;

function deriveStatus(game: Chess): GameStatus {
  if (game.isCheckmate()) return "checkmate";
  if (game.isStalemate()) return "stalemate";
  if (game.isDraw()) return "draw";
  if (game.isCheck()) return "check";
  return "playing";
}

function loadScript(): Move[] {
  const parser = new Chess();
  parser.loadPgn(pgnText);
  return parser.history({ verbose: true });
}

const SCRIPT = loadScript();

function toMoveEvent(
  game: Chess,
  result: Move,
  scriptIndex: number,
): MoveEvent {
  return {
    from: result.from,
    to: result.to,
    piece: result.piece,
    color: result.color,
    captured: result.captured,
    promotion: result.promotion,
    isCapture:
      Boolean(result.captured) ||
      result.flags.includes("c") ||
      result.flags.includes("e"),
    isCastle: result.flags.includes("k") || result.flags.includes("q"),
    isPromotion: Boolean(result.promotion),
    isCheck: game.isCheck(),
    isCheckmate: game.isCheckmate(),
    san: result.san,
    scriptIndex,
  };
}

type MoveHandlers = {
  onAudio?: (event: MoveEvent) => void;
  onVisual?: (event: MoveEvent) => void;
};

export function useGame(handlers: MoveHandlers = {}) {
  const [game] = useState(() => new Chess());
  const [fen, setFen] = useState(game.fen());
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(
    null,
  );
  const [ply, setPly] = useState(0);
  const plyRef = useRef(0);
  const busyRef = useRef(false);
  const leadTimerRef = useRef<number | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const status = useMemo(() => {
    const snapshot = new Chess(fen);
    return deriveStatus(snapshot);
  }, [fen]);

  const turn = useMemo(() => new Chess(fen).turn(), [fen]);

  const sync = useCallback(() => {
    setFen(game.fen());
  }, [game]);

  const clearLeadTimer = useCallback(() => {
    if (leadTimerRef.current !== null) {
      window.clearTimeout(leadTimerRef.current);
      leadTimerRef.current = null;
    }
  }, []);

  const stepNext = useCallback(() => {
    if (busyRef.current) return false;
    const index = plyRef.current;
    if (index >= SCRIPT.length) return false;

    const planned = SCRIPT[index];
    const preview = new Chess(game.fen());
    let result: Move;
    try {
      const moved = preview.move({
        from: planned.from,
        to: planned.to,
        promotion: planned.promotion,
      });
      if (!moved) return false;
      result = moved;
    } catch {
      return false;
    }

    const event = toMoveEvent(preview, result, index);
    busyRef.current = true;
    handlersRef.current.onAudio?.(event);

    const leadMs = event.isCheckmate ? MATE_AUDIO_LEAD_MS : AUDIO_LEAD_MS;

    clearLeadTimer();
    leadTimerRef.current = window.setTimeout(() => {
      leadTimerRef.current = null;
      try {
        game.move({
          from: planned.from,
          to: planned.to,
          promotion: planned.promotion,
        });
      } catch {
        busyRef.current = false;
        return;
      }
      plyRef.current = index + 1;
      setPly(index + 1);
      setLastMove({ from: result.from, to: result.to });
      sync();
      handlersRef.current.onVisual?.(event);
      // Stay busy through mate slow-mo so spacebar can't skip the beat
      if (event.isCheckmate) {
        window.setTimeout(() => {
          busyRef.current = false;
        }, 2000);
      } else {
        busyRef.current = false;
      }
    }, leadMs);

    return true;
  }, [clearLeadTimer, game, sync]);

  const reset = useCallback(() => {
    clearLeadTimer();
    busyRef.current = false;
    game.reset();
    plyRef.current = 0;
    setPly(0);
    setLastMove(null);
    sync();
  }, [clearLeadTimer, game, sync]);

  const board = useMemo(() => new Chess(fen).board(), [fen]);

  return {
    board,
    fen,
    turn,
    status,
    selected: null as Square | null,
    legalTargets: new Set<Square>(),
    lastMove,
    pendingPromotion: null,
    ply,
    totalPlies: SCRIPT.length,
    done: ply >= SCRIPT.length,
    stepNext,
    reset,
    trySelectOrMove: (_square: Square) => {},
    confirmPromotion: (_piece: "q" | "r" | "b" | "n") => {},
    cancelPromotion: () => {},
  };
}
