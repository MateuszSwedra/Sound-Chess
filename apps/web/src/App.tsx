import { useCallback, useEffect, useRef, useState } from "react";
import {
  colorCode,
  pieceCode,
  sonicClient,
  squareToMidi,
  type SonicConnectionState,
} from "./audio/sonicClient";
import { Board, type FlyingPiece } from "./chess/Board";
import { findKingSquare } from "./chess/geometry";
import { useGame } from "./chess/useGame";
import type { MoveEvent } from "./chess/types";
import { Finale } from "./fx/Finale";
import type { NoteBurst } from "./fx/NoteParticles";
import { SanBurst } from "./fx/SanBurst";
import "./App.css";

function showTurnLabel(turn: string) {
  return turn === "w" ? "BIAŁE" : "CZARNE";
}

export default function App() {
  const [sonicState, setSonicState] =
    useState<SonicConnectionState>("disconnected");
  const [noteBursts, setNoteBursts] = useState<NoteBurst[]>([]);
  const [boardFlash, setBoardFlash] = useState<
    null | "capture" | "check" | "mate"
  >(null);
  const [flying, setFlying] = useState<FlyingPiece | null>(null);
  const [sanCue, setSanCue] = useState<{
    san: string;
    tone: "move" | "capture" | "check" | "mate";
    token: number;
  }>({ san: "", tone: "move", token: 0 });
  const [curtain, setCurtain] = useState(true);

  const burstIdRef = useRef(0);
  const flightIdRef = useRef(0);
  const tensionRef = useRef(0);
  const flashTimerRef = useRef<number | null>(null);
  const flightTimerRef = useRef<number | null>(null);

  const triggerFlash = useCallback((kind: "capture" | "check" | "mate") => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    setBoardFlash(kind);
    flashTimerRef.current = window.setTimeout(
      () => {
        setBoardFlash(null);
        flashTimerRef.current = null;
      },
      kind === "mate" ? 1400 : kind === "check" ? 850 : 600,
    );
  }, []);

  const handleMove = useCallback(
    (event: MoveEvent) => {
      // OSC first — tension only rises (builds gravity through the game)
      let tension = tensionRef.current + 0.35;
      if (event.isCapture) tension += 1.1;
      if (event.isCheck) tension += 1.6;
      if (event.isCheckmate) tension = 10;
      tension = Math.min(10, tension);
      tensionRef.current = tension;
      sonicClient.send("/chess/intensity", [Math.round(tension)]);

      const baseArgs = [
        pieceCode(event.piece),
        squareToMidi(event.from),
        squareToMidi(event.to),
        colorCode(event.color),
      ];

      if (event.isCastle) {
        sonicClient.send("/chess/castle", [
          event.san.includes("O-O-O") ? 0 : 1,
          colorCode(event.color),
        ]);
      } else if (event.isCapture) {
        sonicClient.send("/chess/capture", [
          ...baseArgs,
          pieceCode(event.captured ?? "p"),
        ]);
      } else {
        sonicClient.send("/chess/move", baseArgs);
      }

      if (event.isPromotion && event.promotion) {
        sonicClient.send("/chess/promote", [
          pieceCode(event.promotion),
          colorCode(event.color),
          squareToMidi(event.to),
        ]);
      }

      if (event.isCheckmate) {
        sonicClient.send("/chess/mate", [colorCode(event.color)]);
      } else if (event.isCheck) {
        sonicClient.send("/chess/check", [colorCode(event.color)]);
      }

      burstIdRef.current += 1;
      flightIdRef.current += 1;
      const burstId = burstIdRef.current;
      const flightId = flightIdRef.current;

      setNoteBursts((prev) => [
        ...prev.slice(-20),
        {
          id: burstId,
          from: event.from,
          to: event.to,
          color: event.color,
          piece: event.piece,
          isCapture: event.isCapture,
          isCheck: event.isCheck,
          isCheckmate: event.isCheckmate,
        },
      ]);

      if (flightTimerRef.current !== null) {
        window.clearTimeout(flightTimerRef.current);
      }
      setFlying({
        id: flightId,
        from: event.from,
        to: event.to,
        color: event.color,
        piece: event.promotion ?? event.piece,
      });
      flightTimerRef.current = window.setTimeout(() => {
        setFlying(null);
        flightTimerRef.current = null;
      }, event.isCapture || event.isCheck ? 520 : 420);

      const tone: "move" | "capture" | "check" | "mate" = event.isCheckmate
        ? "mate"
        : event.isCheck
          ? "check"
          : event.isCapture
            ? "capture"
            : "move";

      setSanCue((prev) => ({
        san: event.san,
        tone,
        token: prev.token + 1,
      }));

      if (event.isCheckmate) triggerFlash("mate");
      else if (event.isCheck) triggerFlash("check");
      else if (event.isCapture) triggerFlash("capture");
    },
    [triggerFlash],
  );

  const game = useGame(handleMove);

  const spotlight =
    game.status === "check" || game.status === "checkmate"
      ? findKingSquare(game.board, game.turn)
      : null;

  const finaleKind =
    game.status === "checkmate"
      ? "mate"
      : game.status === "stalemate"
        ? "stalemate"
        : game.status === "draw"
          ? "draw"
          : null;

  const winner =
    game.status === "checkmate" ? (game.turn === "w" ? "b" : "w") : null;

  const startShow = useCallback(() => {
    setCurtain(false);
    tensionRef.current = 0;
    sonicClient.send("/chess/intensity", [0]);
    sonicClient.send("/chess/start", [1]);
  }, []);

  const resetShow = useCallback(() => {
    game.reset();
    setNoteBursts([]);
    setFlying(null);
    setBoardFlash(null);
    setSanCue({ san: "", tone: "move", token: 0 });
    tensionRef.current = 0;
    sonicClient.send("/chess/start", [1]);
    sonicClient.send("/chess/intensity", [0]);
  }, [game]);

  useEffect(() => {
    sonicClient.connect();
    return sonicClient.subscribe(setSonicState);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" && curtain) {
        event.preventDefault();
        startShow();
        return;
      }
      if (event.key === "r" || event.key === "R") {
        if (event.target instanceof HTMLElement) {
          const tag = event.target.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA") return;
        }
        event.preventDefault();
        resetShow();
      }
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen();
        } else {
          void document.exitFullscreen();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [curtain, resetShow, startShow]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      if (flightTimerRef.current !== null) {
        window.clearTimeout(flightTimerRef.current);
      }
    };
  }, []);

  return (
    <div className={`app app--show ${curtain ? "app--curtain" : ""}`}>
      <div className="atmosphere" aria-hidden />
      <div
        className={`haze ${boardFlash ? `haze--${boardFlash}` : ""}`}
        aria-hidden
      />

      {curtain ? (
        <div className="curtain">
          <p className="curtain-brand">Sound Chess</p>
          <h1 className="curtain-title">SHOW</h1>
          <p className="curtain-sub">Partia na żywo</p>
          <button type="button" className="reset-btn curtain-btn" onClick={startShow}>
            Start
          </button>
          <p className="curtain-hint">Enter · F pełny ekran · R nowa partia</p>
          <p className={`sonic-dot sonic-dot--${sonicState}`} title={sonicState} />
        </div>
      ) : (
        <>
          <header className="showbar">
            <div className="show-brand" aria-hidden>
              <span>♪</span> Sound Chess
            </div>
            <div
              className={`turn-banner turn-banner--${game.turn} ${
                game.status === "check" || game.status === "checkmate"
                  ? "turn-banner--alert"
                  : ""
              }`}
            >
              <span className="turn-label">
                {game.status === "checkmate"
                  ? "MAT"
                  : game.status === "check"
                    ? "SZACH"
                    : showTurnLabel(game.turn)}
              </span>
            </div>
            <button
              type="button"
              className="ghost-reset"
              onClick={resetShow}
              title="Nowa partia (R)"
            >
              ↻
            </button>
          </header>

          <main className="stage stage--show">
            <Board
              board={game.board}
              selected={game.selected}
              legalTargets={game.legalTargets}
              lastMove={game.lastMove}
              pendingPromotion={game.pendingPromotion}
              noteBursts={noteBursts}
              boardFlash={boardFlash}
              flying={flying}
              spotlight={spotlight}
              onSquareClick={game.trySelectOrMove}
              onPromote={game.confirmPromotion}
              onCancelPromotion={game.cancelPromotion}
            />
            <SanBurst
              san={sanCue.san}
              tone={sanCue.tone}
              token={sanCue.token}
            />
          </main>

          <Finale kind={finaleKind} winner={winner} onAgain={resetShow} />
        </>
      )}
    </div>
  );
}
