import { useEffect, useRef } from "react";
import type { Color, PieceSymbol, Square } from "chess.js";
import { DISPLAY_FILES, DISPLAY_RANKS } from "../chess/types";

export type NoteBurst = {
  id: number;
  from: Square;
  to: Square;
  color: Color;
  piece: PieceSymbol;
  isCapture: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
  stroke?: string;
  glyph: "♩" | "♪" | "♫" | "♬" | "♭" | "♯";
  kind: "fly" | "burst" | "ring" | "spark" | "pulse";
  cx?: number;
  cy?: number;
  progress?: number;
  speed?: number;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
  radius?: number;
  grow?: number;
  lineWidth?: number;
};

type Props = {
  bursts: NoteBurst[];
};

const PIECE_HUE: Record<PieceSymbol, number> = {
  p: 42,
  n: 168,
  b: 198,
  r: 12,
  q: 280,
  k: 48,
};

const GLYPHS: Particle["glyph"][] = ["♩", "♪", "♫", "♬", "♭", "♯"];

function squareCenter(square: Square, size: number) {
  const fileIndex = DISPLAY_FILES.indexOf(
    square[0] as (typeof DISPLAY_FILES)[number],
  );
  const rankIndex = DISPLAY_RANKS.indexOf(
    square[1] as (typeof DISPLAY_RANKS)[number],
  );
  const cell = size / 8;
  return {
    x: fileIndex * cell + cell / 2,
    y: rankIndex * cell + cell / 2,
  };
}

function noteColor(color: Color, piece: PieceSymbol, capture: boolean) {
  const hue = capture ? (PIECE_HUE[piece] + 20) % 360 : PIECE_HUE[piece];
  const light = color === "w" ? 78 : 64;
  const sat = capture ? 95 : 78;
  return `hsl(${hue} ${sat}% ${light}%)`;
}

function checkColor(intense: boolean) {
  return intense ? "hsl(8 95% 62%)" : "hsl(18 92% 58%)";
}

export function NoteParticles({ bursts }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const seenRef = useRef<Set<number>>(new Set());
  const rafRef = useRef<number>(0);
  const runningRef = useRef(false);
  const kickRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let spawned = false;
    for (const burst of bursts) {
      if (seenRef.current.has(burst.id)) continue;
      seenRef.current.add(burst.id);
      spawned = true;

      const size = canvas.clientWidth || 600;
      const from = squareCenter(burst.from, size);
      const to = squareCenter(burst.to, size);
      const midX = (from.x + to.x) / 2;
      const midY = (from.y + to.y) / 2;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.hypot(dx, dy) || 1;
      const nx = -dy / length;
      const ny = dx / length;

      const dramatic = burst.isCapture || burst.isCheck || burst.isCheckmate;
      const count = burst.isCheckmate ? 18 : burst.isCapture ? 14 : burst.isCheck ? 11 : 8;

      for (let i = 0; i < count; i++) {
        const offset = (i / Math.max(count - 1, 1) - 0.5) * (dramatic ? 56 : 40);
        const curve = (dramatic ? 42 : 30) + Math.random() * 48;
        particlesRef.current.push({
          kind: "fly",
          x: from.x,
          y: from.y,
          vx: 0,
          vy: 0,
          life: 0,
          maxLife: (dramatic ? 1.15 : 0.95) + Math.random() * 0.45,
          size: (dramatic ? 26 : 20) + Math.random() * 16,
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * (dramatic ? 7 : 4),
          color: burst.isCheck || burst.isCheckmate
            ? checkColor(burst.isCheckmate)
            : noteColor(burst.color, burst.piece, burst.isCapture),
          stroke: "rgba(255,255,255,0.55)",
          glyph: GLYPHS[i % GLYPHS.length],
          startX: from.x + nx * offset * 0.25,
          startY: from.y + ny * offset * 0.25,
          endX: to.x + nx * offset * 0.2,
          endY: to.y + ny * offset * 0.2,
          cx: midX + nx * curve * (i % 2 === 0 ? 1 : -1),
          cy: midY + ny * curve * (i % 2 === 0 ? 1 : -1),
          progress: Math.random() * -0.15,
          speed: 0.75 + Math.random() * 0.4,
        });
      }

      if (burst.isCapture || burst.isCheckmate) {
        for (let r = 0; r < (burst.isCheckmate ? 3 : 2); r++) {
          particlesRef.current.push({
            kind: "ring",
            x: to.x,
            y: to.y,
            vx: 0,
            vy: 0,
            life: -r * 0.08,
            maxLife: 0.85 + r * 0.12,
            size: 1,
            rotation: 0,
            spin: 0,
            color: burst.isCheckmate
              ? "hsla(8, 95%, 60%, 0.9)"
              : "hsla(28, 95%, 62%, 0.85)",
            radius: 8,
            grow: 140 + r * 55,
            lineWidth: 4 - r * 0.6,
            glyph: "♪",
          });
        }

        const shards = burst.isCheckmate ? 16 : 12;
        for (let i = 0; i < shards; i++) {
          const angle = (Math.PI * 2 * i) / shards + Math.random() * 0.25;
          const speed = 140 + Math.random() * 220;
          particlesRef.current.push({
            kind: "burst",
            x: to.x,
            y: to.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: 0.85 + Math.random() * 0.4,
            size: 20 + Math.random() * 16,
            rotation: Math.random() * Math.PI,
            spin: (Math.random() - 0.5) * 10,
            color: burst.isCheckmate
              ? checkColor(true)
              : noteColor(burst.color, burst.piece, true),
            stroke: "rgba(255,245,220,0.7)",
            glyph: GLYPHS[i % GLYPHS.length],
          });
        }

        for (let i = 0; i < 10; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 40 + Math.random() * 120;
          particlesRef.current.push({
            kind: "spark",
            x: to.x,
            y: to.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 40,
            life: 0,
            maxLife: 0.5 + Math.random() * 0.35,
            size: 3 + Math.random() * 4,
            rotation: 0,
            spin: 0,
            color: "hsla(45, 100%, 75%, 1)",
            glyph: "♪",
          });
        }
      }

      if (burst.isCheck || burst.isCheckmate) {
        particlesRef.current.push({
          kind: "pulse",
          x: size / 2,
          y: size / 2,
          vx: 0,
          vy: 0,
          life: 0,
          maxLife: burst.isCheckmate ? 1.2 : 0.75,
          size: size * 0.7,
          rotation: 0,
          spin: 0,
          color: burst.isCheckmate
            ? "rgba(220, 48, 36, 0.28)"
            : "rgba(255, 92, 48, 0.2)",
          grow: size * 0.15,
          glyph: "♯",
        });

        const rays = burst.isCheckmate ? 10 : 6;
        for (let i = 0; i < rays; i++) {
          const angle = (Math.PI * 2 * i) / rays;
          particlesRef.current.push({
            kind: "fly",
            x: to.x,
            y: to.y,
            vx: 0,
            vy: 0,
            life: 0,
            maxLife: 1.1,
            size: 24 + Math.random() * 12,
            rotation: angle,
            spin: (Math.random() - 0.5) * 3,
            color: checkColor(burst.isCheckmate),
            stroke: "rgba(255,200,180,0.8)",
            glyph: GLYPHS[i % GLYPHS.length],
            startX: to.x,
            startY: to.y,
            endX: to.x + Math.cos(angle) * (90 + Math.random() * 50),
            endY: to.y + Math.sin(angle) * (90 + Math.random() * 50),
            cx: to.x + Math.cos(angle + 0.4) * 40,
            cy: to.y + Math.sin(angle + 0.4) * 40,
            progress: 0,
            speed: 0.85 + Math.random() * 0.3,
          });
        }
      }
    }

    if (spawned) kickRef.current?.();
  }, [bursts]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let last = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const size = Math.min(parent.clientWidth, parent.clientHeight);
      // Cap DPR — full retina is costly on weak GPUs, looks nearly the same
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(size * dpr));
      canvas.height = Math.max(1, Math.floor(size * dpr));
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    const tick = (now: number) => {
      if (particlesRef.current.length === 0) {
        runningRef.current = false;
        rafRef.current = 0;
        ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
        return;
      }

      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const size = canvas.clientWidth;
      ctx.clearRect(0, 0, size, size);

      const next: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life < 0) {
          next.push(p);
          continue;
        }
        const t = p.life / p.maxLife;
        if (t >= 1) continue;

        if (p.kind === "fly") {
          p.progress = (p.progress ?? 0) + dt * (p.speed ?? 1);
          const u = Math.min(1, Math.max(0, p.progress));
          const omu = 1 - u;
          const sx = p.startX ?? p.x;
          const sy = p.startY ?? p.y;
          const cx = p.cx ?? sx;
          const cy = p.cy ?? sy;
          const ex = p.endX ?? p.x;
          const ey = p.endY ?? p.y;
          p.x = omu * omu * sx + 2 * omu * u * cx + u * u * ex;
          p.y = omu * omu * sy + 2 * omu * u * cy + u * u * ey;
        } else if (p.kind === "burst" || p.kind === "spark") {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.95;
          p.vy *= 0.95;
          p.vy += (p.kind === "spark" ? 90 : 55) * dt;
        }

        p.rotation += p.spin * dt;
        const alpha =
          t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.88);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowBlur = 0;

        if (p.kind === "ring") {
          const radius = (p.radius ?? 8) + (p.grow ?? 100) * t;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, (p.lineWidth ?? 3) * (1 - t));
          ctx.stroke();
        } else if (p.kind === "pulse") {
          const radius = (p.size ?? 100) + (p.grow ?? 40) * Math.sin(t * Math.PI);
          const gradient = ctx.createRadialGradient(
            p.x,
            p.y,
            radius * 0.15,
            p.x,
            p.y,
            radius,
          );
          gradient.addColorStop(0, p.color);
          gradient.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, size, size);
        } else if (p.kind === "spark") {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else {
          const scale =
            p.kind === "burst"
              ? 1.15 + Math.sin(t * Math.PI) * 0.45
              : 1 + Math.sin(t * Math.PI) * 0.35;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.font = `700 ${p.size * scale}px "Segoe UI Symbol", "Apple Color Emoji", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = p.color;
          ctx.fillText(p.glyph, 0, 0);
        }

        ctx.restore();
        next.push(p);
      }

      particlesRef.current = next;
      rafRef.current = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (runningRef.current) return;
      runningRef.current = true;
      last = performance.now();
      rafRef.current = requestAnimationFrame(tick);
    };
    kickRef.current = kick;

    return () => {
      kickRef.current = null;
      runningRef.current = false;
      cancelAnimationFrame(rafRef.current);
      observer.disconnect();
    };
  }, []);

  return <canvas className="note-layer" ref={canvasRef} aria-hidden />;
}
