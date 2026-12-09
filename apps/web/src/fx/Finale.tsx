type Props = {
  kind: "mate" | "draw" | "stalemate" | null;
  winner: "w" | "b" | null;
  onAgain: () => void;
};

export function Finale({ kind, winner, onAgain }: Props) {
  if (!kind) return null;

  const title =
    kind === "mate"
      ? winner === "w"
        ? "BIAŁE"
        : "CZARNE"
      : kind === "stalemate"
        ? "PAT"
        : "REMIS";

  const subtitle =
    kind === "mate" ? "WYGRYWAJĄ" : kind === "stalemate" ? "PARTIA ZAKOŃCZONA" : "PARTIA ZAKOŃCZONA";

  return (
    <div className={`finale finale--${kind}`} role="dialog" aria-modal="true">
      <div className="finale-card">
        {kind === "mate" ? <p className="finale-kicker">{subtitle}</p> : null}
        <h2 className="finale-title">{title}</h2>
        {kind === "mate" ? <p className="finale-sub">MAT</p> : <p className="finale-sub">{subtitle}</p>}
        <button type="button" className="reset-btn finale-btn" onClick={onAgain}>
          Kolejna partia
        </button>
      </div>
    </div>
  );
}
