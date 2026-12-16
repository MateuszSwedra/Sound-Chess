import { useCallback, useEffect, useRef, useState } from "react";
import {
  colorCode,
  pieceCode,
  sonicClient,
  squareToMidi,
  type SonicConnectionState,
} from "./audio/sonicClient";
import {
  CUSTOM_CAPTURE_PIECES,
  PORTRAITS,
  REEL_VIDEOS,
  SPECTACLE_AFTER_PLY,
  showMedia,
} from "./audio/showMedia";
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
  const [spectacle, setSpectacle] = useState(false);

  const burstIdRef = useRef(0);
  const flightIdRef = useRef(0);
  const flashTimerRef = useRef<number | null>(null);
  const flightTimerRef = useRef<number | null>(null);
  const reelRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const spectacleRef = useRef(false);
  const knightThemePlayedRef = useRef(false);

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

  const handleAudio = useCallback((event: MoveEvent) => {
    const intensity = event.isCheckmate
      ? 3
      : event.isCheck
        ? 2
        : event.isCapture
          ? 1
          : 0;
    sonicClient.send("/chess/intensity", [intensity]);

    const baseArgs = [
      pieceCode(event.piece),
      squareToMidi(event.from),
      squareToMidi(event.to),
      colorCode(event.color),
    ];

    const materialsOn = spectacleRef.current;

    // Koń Rafał — first time Black lands a knight on e2 (19… Ne2+)
    if (
      !knightThemePlayedRef.current &&
      event.color === "b" &&
      event.piece === "n" &&
      event.to === "e2"
    ) {
      knightThemePlayedRef.current = true;
      showMedia.playKnightTheme();
    }

    if (event.isCastle) {
      sonicClient.send("/chess/castle", [
        event.san.includes("O-O-O") ? 0 : 1,
        colorCode(event.color),
      ]);
    } else if (event.isCapture) {
      const captured = event.captured ?? "p";
      const useCustom =
        materialsOn && CUSTOM_CAPTURE_PIECES.has(captured);
      if (!useCustom) {
        sonicClient.send("/chess/capture", [
          ...baseArgs,
          pieceCode(captured),
        ]);
      }
      if (materialsOn) {
        showMedia.playCaptureSfx(captured);
      }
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
  }, []);

  const handleVisual = useCallback(
    (event: MoveEvent) => {
      burstIdRef.current += 1;
      flightIdRef.current += 1;
      const burstId = burstIdRef.current;
      const flightId = flightIdRef.current;

      setNoteBursts((prev) => [
        ...prev.slice(-6),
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

  const game = useGame({ onAudio: handleAudio, onVisual: handleVisual });

  useEffect(() => {
    if (game.ply < SPECTACLE_AFTER_PLY) return;

    if (!spectacleRef.current) {
      spectacleRef.current = true;
      setSpectacle(true);
      // Stop Sonic Pi river bed before remixes
      sonicClient.send("/chess/spectacle", [1]);
      showMedia.enterSpectacle();
    }

    // Equal thirds: Call Me Maybe → Siebie zapytasz → Szklanki
    showMedia.syncRemixForPly(game.ply);
  }, [game.ply]);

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

  // Finale: remix out → river bed back in Sonic Pi
  useEffect(() => {
    if (!finaleKind) return;

    showMedia.fadeOutRemix(2400);
    const riverTimer = window.setTimeout(() => {
      sonicClient.send("/chess/river", [1]);
    }, 900);

    return () => window.clearTimeout(riverTimer);
  }, [finaleKind]);

  const startShow = useCallback(() => {
    setCurtain(false);
    showMedia.arm();
    sonicClient.send("/chess/start", [1]);
  }, []);

  const resetShow = useCallback(() => {
    spectacleRef.current = false;
    knightThemePlayedRef.current = false;
    setSpectacle(false);
    showMedia.stop();
    game.reset();
    setNoteBursts([]);
    setFlying(null);
    setBoardFlash(null);
    setSanCue({ san: "", tone: "move", token: 0 });
    showMedia.arm();
    sonicClient.send("/chess/start", [1]);
    sonicClient.send("/chess/intensity", [0]);
  }, [game]);

  const advanceMove = useCallback(() => {
    if (curtain) return;
    game.stepNext();
  }, [curtain, game]);

  useEffect(() => {
    sonicClient.connect();
    return sonicClient.subscribe(setSonicState);
  }, []);

  useEffect(() => {
    if (!spectacle) return;
    for (const video of reelRefs.current) {
      if (!video) continue;
      video.muted = true;
      void video.play().catch(() => {});
    }
  }, [spectacle]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement) {
        const tag = event.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
      }

      if (event.key === "Enter" && curtain) {
        event.preventDefault();
        startShow();
        return;
      }

      if (event.code === "Space" || event.key === " ") {
        event.preventDefault();
        if (curtain) {
          startShow();
          return;
        }
        advanceMove();
        return;
      }

      if (event.key === "r" || event.key === "R") {
        event.preventDefault();
        resetShow();
        return;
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
  }, [advanceMove, curtain, resetShow, startShow]);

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
    <div
      className={[
        "app",
        "app--show",
        curtain ? "app--curtain" : "",
        spectacle ? "app--spectacle" : "app--classic",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="atmosphere" aria-hidden />
      <div
        className={`haze ${boardFlash ? `haze--${boardFlash}` : ""}`}
        aria-hidden
      />

      {curtain ? (
        <div className="curtain">
          <p className="curtain-brand">Sound Chess</p>
          <h1 className="curtain-title">SHOW</h1>
          <p className="curtain-sub">Partia stulecia · Byrne vs Fischer</p>
          <button type="button" className="reset-btn curtain-btn" onClick={startShow}>
            Start
          </button>
          <p className="curtain-hint">Spacja = następny ruch · F pełny ekran · R od początku</p>
          <p className={`sonic-dot sonic-dot--${sonicState}`} title={sonicState} />
        </div>
      ) : (
        <>
          <aside className="reel-rail" aria-hidden={!spectacle}>
            {PORTRAITS.map((portrait) => (
              <figure
                key={portrait.name}
                className={`reel reel--portrait reel--${portrait.side} ${
                  spectacle ? "reel--covered" : ""
                }`}
              >
                <img
                  src={portrait.src}
                  alt={portrait.name}
                  width={250}
                  height={341}
                  decoding="async"
                />
                <figcaption className="portrait-caption">
                  <span className="portrait-name">{portrait.name}</span>
                  <span className="portrait-role">{portrait.role}</span>
                </figcaption>
              </figure>
            ))}
            {spectacle
              ? REEL_VIDEOS.map((reel, index) => (
                  <div
                    key={reel.label}
                    className={`reel reel--video reel--${reel.side}`}
                  >
                    <video
                      ref={(el) => {
                        reelRefs.current[index] = el;
                      }}
                      src={reel.src}
                      muted
                      loop
                      autoPlay
                      playsInline
                      preload="metadata"
                    />
                  </div>
                ))
              : null}
          </aside>

          <header className="showbar">
            <p className="remix-hint remix-hint--quiet">
              {spectacle ? "remix" : "Sonic Pi"}
            </p>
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
              {!spectacle ? (
                <div className="turn-match" aria-label="Informacje o partii">
                  <span className="turn-match-kicker">Partia stulecia</span>
                  <span className="turn-match-line">
                    Byrne vs Fischer · New York 1956
                  </span>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="ghost-reset"
              onClick={resetShow}
              title="Od początku (R)"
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
              interactive={false}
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
