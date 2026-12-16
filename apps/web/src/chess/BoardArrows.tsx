import type { Square } from "chess.js";
import { squareToPercent } from "./geometry";

export type BoardArrow = {
  from: Square;
  to: Square;
};

type Props = {
  arrows: BoardArrow[];
  draft: BoardArrow | null;
};

const SHORTEN = 5.5;

function arrowKey(a: BoardArrow) {
  return `${a.from}-${a.to}`;
}

function shaft(from: Square, to: Square) {
  const a = squareToPercent(from);
  const b = squareToPercent(to);
  const dx = b.left - a.left;
  const dy = b.top - a.top;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Pull tip back so the head sits on the target square center
  const tipX = b.left - ux * SHORTEN;
  const tipY = b.top - uy * SHORTEN;
  const baseX = a.left + ux * 1.2;
  const baseY = a.top + uy * 1.2;
  return { baseX, baseY, tipX, tipY, ux, uy };
}

function ArrowMark({ from, to, draft }: BoardArrow & { draft?: boolean }) {
  const { baseX, baseY, tipX, tipY, ux, uy } = shaft(from, to);
  const head = 4.2;
  const wing = 2.6;
  // Perpendicular for arrowhead wings
  const px = -uy;
  const py = ux;
  const backX = tipX - ux * head;
  const backY = tipY - uy * head;
  const leftX = backX + px * wing;
  const leftY = backY + py * wing;
  const rightX = backX - px * wing;
  const rightY = backY - py * wing;

  return (
    <g className={draft ? "board-arrow board-arrow--draft" : "board-arrow"}>
      <line
        x1={baseX}
        y1={baseY}
        x2={backX}
        y2={backY}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <polygon
        points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`}
      />
    </g>
  );
}

export function BoardArrows({ arrows, draft }: Props) {
  const showDraft =
    draft && draft.from !== draft.to
      ? !arrows.some((a) => arrowKey(a) === arrowKey(draft))
      : false;

  return (
    <svg
      className="board-arrows"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden
    >
      {arrows.map((a) => (
        <ArrowMark key={arrowKey(a)} from={a.from} to={a.to} />
      ))}
      {showDraft && draft ? (
        <ArrowMark from={draft.from} to={draft.to} draft />
      ) : null}
    </svg>
  );
}

export function toggleArrow(arrows: BoardArrow[], next: BoardArrow): BoardArrow[] {
  const key = arrowKey(next);
  if (arrows.some((a) => arrowKey(a) === key)) {
    return arrows.filter((a) => arrowKey(a) !== key);
  }
  return [...arrows, next];
}
