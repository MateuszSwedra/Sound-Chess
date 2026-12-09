import { useCallback, useMemo, useState } from "react";
import { Chess, type PieceSymbol, type Square } from "chess.js";
import type { GameStatus, MoveEvent, PendingPromotion } from "./types";

function deriveStatus(game: Chess): GameStatus {
  if (game.isCheckmate()) return "checkmate";
  if (game.isStalemate()) return "stalemate";
  if (game.isDraw()) return "draw";
  if (game.isCheck()) return "check";
  return "playing";
}

export function useGame(onMove?: (event: MoveEvent) => void) {
  const [game] = useState(() => new Chess());
  const [fen, setFen] = useState(game.fen());
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] =
    useState<PendingPromotion | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(
    null,
  );

  const status = useMemo(() => {
    const snapshot = new Chess(fen);
    return deriveStatus(snapshot);
  }, [fen]);

  const turn = useMemo(() => new Chess(fen).turn(), [fen]);

  const legalTargets = useMemo(() => {
    if (!selected) return new Set<Square>();
    const snapshot = new Chess(fen);
    const moves = snapshot.moves({ square: selected, verbose: true });
    return new Set(moves.map((move) => move.to));
  }, [fen, selected]);

  const sync = useCallback(() => {
    setFen(game.fen());
  }, [game]);

  const emitMove = useCallback(
    (event: MoveEvent) => {
      onMove?.(event);
    },
    [onMove],
  );

  const applyMove = useCallback(
    (from: Square, to: Square, promotion?: PieceSymbol) => {
      try {
        const result = game.move({ from, to, promotion });
        if (!result) return false;

        const event: MoveEvent = {
          from,
          to,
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
        };

        setLastMove({ from, to });
        setSelected(null);
        setPendingPromotion(null);
        sync();
        emitMove(event);
        return true;
      } catch {
        return false;
      }
    },
    [emitMove, game, sync],
  );

  const trySelectOrMove = useCallback(
    (square: Square) => {
      if (pendingPromotion) return;
      if (status === "checkmate" || status === "stalemate" || status === "draw") {
        return;
      }

      const snapshot = new Chess(fen);
      const piece = snapshot.get(square);

      if (selected) {
        if (selected === square) {
          setSelected(null);
          return;
        }

        const moves = snapshot.moves({ square: selected, verbose: true });
        const match = moves.find((move) => move.to === square);
        if (!match) {
          if (piece && piece.color === snapshot.turn()) {
            setSelected(square);
          } else {
            setSelected(null);
          }
          return;
        }

        if (match.promotion) {
          setPendingPromotion({
            from: selected,
            to: square,
            color: match.color,
          });
          return;
        }

        applyMove(selected, square);
        return;
      }

      if (piece && piece.color === snapshot.turn()) {
        setSelected(square);
      }
    },
    [applyMove, fen, pendingPromotion, selected, status],
  );

  const confirmPromotion = useCallback(
    (piece: PieceSymbol) => {
      if (!pendingPromotion) return;
      applyMove(pendingPromotion.from, pendingPromotion.to, piece);
    },
    [applyMove, pendingPromotion],
  );

  const cancelPromotion = useCallback(() => {
    setPendingPromotion(null);
  }, []);

  const reset = useCallback(() => {
    game.reset();
    setSelected(null);
    setPendingPromotion(null);
    setLastMove(null);
    sync();
  }, [game, sync]);

  const board = useMemo(() => new Chess(fen).board(), [fen]);

  return {
    board,
    fen,
    turn,
    status,
    selected,
    legalTargets,
    lastMove,
    pendingPromotion,
    trySelectOrMove,
    confirmPromotion,
    cancelPromotion,
    reset,
  };
}
