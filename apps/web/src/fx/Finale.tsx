import { PORTRAITS } from "../audio/showMedia";

type Props = {
  kind: "mate" | "draw" | "stalemate" | null;
  winner: "w" | "b" | null;
  onAgain: () => void;
};

const FISCHER = PORTRAITS.find((p) => p.side === "right") ?? PORTRAITS[1];

export function Finale({ kind, winner, onAgain }: Props) {
  if (!kind) return null;

  if (kind === "mate") {
    const sideLabel = winner === "w" ? "BIAŁE" : "CZARNE";
    return (
      <div className="finale finale--mate finale--edit" role="dialog" aria-modal="true">
        <div className="finale-edit">
          <div className="finale-hero-frame" aria-hidden>
            <img
              className="finale-hero"
              src={FISCHER.src}
              alt=""
              width={640}
              height={860}
              decoding="async"
            />
            <div className="finale-hero-veil" />
          </div>
          <div className="finale-edit-copy">
            <p className="finale-kicker">New York 1956 · Byrne vs Fischer</p>
            <h2 className="finale-gotc">Game of the Century</h2>
            <p className="finale-name">Bobby Fischer</p>
            <p className="finale-result">MAT · {sideLabel}</p>
            <button
              type="button"
              className="reset-btn finale-btn"
              onClick={onAgain}
            >
              Kolejna partia
            </button>
          </div>
        </div>
      </div>
    );
  }

  const title = kind === "stalemate" ? "PAT" : "REMIS";

  return (
    <div className={`finale finale--${kind}`} role="dialog" aria-modal="true">
      <div className="finale-card">
        <h2 className="finale-title">{title}</h2>
        <p className="finale-sub">PARTIA ZAKOŃCZONA</p>
        <button type="button" className="reset-btn finale-btn" onClick={onAgain}>
          Kolejna partia
        </button>
      </div>
    </div>
  );
}
