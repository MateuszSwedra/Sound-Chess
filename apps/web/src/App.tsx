import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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
  SPECTACLE_AFTER_PLY,
  reelsForBeat,
  showMedia,
} from "./audio/showMedia";
import { Board, type FlyingPiece } from "./chess/Board";
import { findKingSquare, squareToPercent } from "./chess/geometry";
import { useGame } from "./chess/useGame";
import type { MoveEvent } from "./chess/types";
import {
  cinematicAfterMove,
  type CinematicState,
} from "./fx/cinematic";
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
  const [cinematic, setCinematic] = useState<CinematicState | null>(null);
  const [finaleReady, setFinaleReady] = useState(false);

  const burstIdRef = useRef(0);
  const flightIdRef = useRef(0);
  const flashTimerRef = useRef<number | null>(null);
  const flightTimerRef = useRef<number | null>(null);
  const cinematicTimerRef = useRef<number | null>(null);
  const finaleTimerRef = useRef<number | null>(null);

  const MATE_FLIGHT_MS = 1800;
  const MATE_FINALE_DELAY_MS = 2200;
  const reelRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const spectacleRef = useRef(false);
  const knightThemePlayedRef = useRef(false);
  const knightSeriesRef = useRef({ used: false });
  const cinematicRef = useRef<CinematicState | null>(null);
  cinematicRef.current = cinematic;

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
      kind === "mate" ? 2000 : kind === "check" ? 850 : 600,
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

  const applyCinematic = useCallback((event: MoveEvent) => {
    const { next, holdMs } = cinematicAfterMove(
      event,
      cinematicRef.current,
      knightSeriesRef.current,
    );

    const replaceTimer =
      next === null || (holdMs !== null && holdMs > 0);

    if (replaceTimer && cinematicTimerRef.current !== null) {
      window.clearTimeout(cinematicTimerRef.current);
      cinematicTimerRef.current = null;
    }

    setCinematic(next);

    if (holdMs !== null && holdMs > 0) {
      const mode = next?.mode;
      cinematicTimerRef.current = window.setTimeout(() => {
        setCinematic((cur) => (cur?.mode === mode ? null : cur));
        cinematicTimerRef.current = null;
      }, holdMs);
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

      const flightMs = event.isCheckmate
        ? MATE_FLIGHT_MS
        : event.isCapture || event.isCheck
          ? 520
          : 420;

      setFlying({
        id: flightId,
        from: event.from,
        to: event.to,
        color: event.color,
        piece: event.promotion ?? event.piece,
        slow: event.isCheckmate,
      });
      flightTimerRef.current = window.setTimeout(() => {
        setFlying(null);
        flightTimerRef.current = null;
      }, flightMs);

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

      applyCinematic(event);

      if (event.isCheckmate) {
        // Cut Leosia / remix immediately — only Sonic Pi from here
        showMedia.killRemix();
        setFinaleReady(false);
        if (finaleTimerRef.current !== null) {
          window.clearTimeout(finaleTimerRef.current);
        }
        finaleTimerRef.current = window.setTimeout(() => {
          setFinaleReady(true);
          finaleTimerRef.current = null;
        }, MATE_FINALE_DELAY_MS);
        triggerFlash("mate");
      } else if (event.isCheck) triggerFlash("check");
      else if (event.isCapture) triggerFlash("capture");
    },
    [applyCinematic, triggerFlash],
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

    // Equal thirds: Baba na rowerze → Siebie zapytasz → MGNG COCO
    showMedia.syncRemixForPly(game.ply);
  }, [game.ply]);

  const kingSpot =
    game.status === "check" || game.status === "checkmate"
      ? findKingSquare(game.board, game.turn)
      : null;
  const spotlight = kingSpot ?? cinematic?.spot ?? null;

  const zoomOrigin = cinematic ? squareToPercent(cinematic.focus) : null;

  // Side screens off during cinematic zoom; otherwise rotate teledyski
  const activeReels = useMemo(() => {
    if (!spectacle || cinematic) return null;
    return reelsForBeat(game.ply);
  }, [spectacle, cinematic, game.ply]);

  const finaleKind =
    game.status === "checkmate"
      ? "mate"
      : game.status === "stalemate"
        ? "stalemate"
        : game.status === "draw"
          ? "draw"
          : null;

  const showFinale =
    finaleKind !== null &&
    (finaleKind !== "mate" || finaleReady);

  const winner =
    game.status === "checkmate" ? (game.turn === "w" ? "b" : "w") : null;

  // Finale card up → river bed only (remix already killed on mate)
  useEffect(() => {
    if (!showFinale) return;

    setCinematic(null);
    knightSeriesRef.current.used = false;
    showMedia.killRemix();
    sonicClient.send("/chess/river", [1]);
  }, [showFinale]);

  const startShow = useCallback(() => {
    setCurtain(false);
    showMedia.arm();
    sonicClient.send("/chess/start", [1]);
  }, []);

  const resetShow = useCallback(() => {
    spectacleRef.current = false;
    knightThemePlayedRef.current = false;
    knightSeriesRef.current.used = false;
    if (cinematicTimerRef.current !== null) {
      window.clearTimeout(cinematicTimerRef.current);
      cinematicTimerRef.current = null;
    }
    setSpectacle(false);
    setCinematic(null);
    setFinaleReady(false);
    if (finaleTimerRef.current !== null) {
      window.clearTimeout(finaleTimerRef.current);
      finaleTimerRef.current = null;
    }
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
    if (!activeReels) return;
    for (const video of reelRefs.current) {
      if (!video) continue;
      video.muted = true;
      void video.play().catch(() => {});
    }
  }, [activeReels]);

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
      if (cinematicTimerRef.current !== null) {
        window.clearTimeout(cinematicTimerRef.current);
      }
      if (finaleTimerRef.current !== null) {
        window.clearTimeout(finaleTimerRef.current);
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
        cinematic ? `app--cinematic app--cinematic-${cinematic.mode}` : "",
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
          <aside
            className={`reel-rail ${cinematic ? "reel-rail--hidden" : ""}`}
            aria-hidden={!spectacle || Boolean(cinematic)}
          >
            {PORTRAITS.map((portrait) => (
              <figure
                key={portrait.name}
                className={`reel reel--portrait reel--${portrait.side} ${
                  spectacle || cinematic ? "reel--covered" : ""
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
            {activeReels
              ? activeReels.map((reel, index) => (
                  <div
                    key={`${reel.label}-${reel.side}`}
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

          <main
            className={[
              "stage",
              "stage--show",
              cinematic ? `stage--cinematic stage--cinematic-${cinematic.mode}` : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={
              zoomOrigin
                ? ({
                    "--zoom-x": `${zoomOrigin.left}%`,
                    "--zoom-y": `${zoomOrigin.top}%`,
                  } as CSSProperties)
                : undefined
            }
          >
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

          <Finale
            kind={showFinale ? finaleKind : null}
            winner={winner}
            onAgain={resetShow}
          />
        </>
      )}
    </div>
  );
}
