const REMIXES = [
  { src: "/media/remixy/baba-na-rowerze.mp3", startAt: 0 },
  { src: "/media/remixy/siebie-zapytasz.mp3", startAt: 0 },
  /** MGNG — COCO: drop in at 0:27 */
  { src: "/media/remixy/coco.mp3", startAt: 27 },
] as const;

/** Remix index that unlocks the Boxdel COCO teledysk. */
export const COCO_REMIX_INDEX = 2;

const SFX = {
  queen: "/media/sfx/queen-capture.mp3",
  knight: "/media/sfx/knight-capture.mp3",
} as const;

/** Captures handled by browser media — skip Sonic Pi capture for these. */
export const CUSTOM_CAPTURE_PIECES = new Set(["q", "n"]);

/** After this many plies (one before Bxb6), spectacle phase begins. */
export const SPECTACLE_AFTER_PLY = 34;

/** Full Game of the Century length (Byrne–Fischer). */
export const GAME_PLY_COUNT = 82;

const CROSSFADE_MS = 1400;

/** Equal thirds of the spectacle stretch → remix 0 / 1 / 2. */
export function remixIndexForPly(ply: number): number {
  if (ply < SPECTACLE_AFTER_PLY) return 0;
  const span = Math.max(1, GAME_PLY_COUNT - SPECTACLE_AFTER_PLY);
  const progress = Math.min(0.999, (ply - SPECTACLE_AFTER_PLY) / span);
  return Math.min(REMIXES.length - 1, Math.floor(progress * REMIXES.length));
}

class ShowMedia {
  private remix: HTMLAudioElement | null = null;
  private outgoing: HTMLAudioElement | null = null;
  private remixIndex = -1;
  private remixTargetVolume = 0.42;
  private spectacle = false;
  private queenSfx: HTMLAudioElement | null = null;
  private knightSfx: HTMLAudioElement | null = null;
  private duckTimer: number | null = null;
  private fadeTimer: number | null = null;
  private audioCtx: AudioContext | null = null;
  private queenBuffer: AudioBuffer | null = null;
  private remixPreload: HTMLAudioElement[] = [];

  /** Unlock audio + preload SFX / remixes — no playback yet. */
  arm() {
    this.ensureAudioCtx();
    this.preloadSfx();
    this.preloadRemixes();
  }

  /** Phase 2: remix bed + material SFX enabled. */
  enterSpectacle() {
    this.arm();
    this.spectacle = true;
    this.crossfadeTo(0, true);
  }

  /**
   * Keep remix aligned with ply — equal thirds after spectacle start.
   * Baba na rowerze → Siebie zapytasz → MGNG COCO, with crossfade.
   */
  syncRemixForPly(ply: number) {
    if (!this.spectacle) return;
    const next = remixIndexForPly(ply);
    if (next === this.remixIndex) return;
    this.crossfadeTo(next, false);
  }

  currentRemixIndex() {
    return this.remixIndex;
  }

  /**
   * End of party — kill browser remix completely (no quiet Leosia under river).
   */
  killRemix() {
    this.spectacle = false;
    this.remixIndex = -1;
    this.clearFade();
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }

    const tracks = [this.remix, this.outgoing];
    this.remix = null;
    this.outgoing = null;

    for (const track of tracks) {
      if (!track) continue;
      try {
        track.pause();
        track.currentTime = 0;
        track.volume = 0;
      } catch {
        /* ignore */
      }
    }
  }

  /** @deprecated use killRemix — kept as alias */
  fadeOutRemix(_ms = 2200) {
    this.killRemix();
  }

  stop() {
    this.spectacle = false;
    this.remixIndex = -1;
    this.clearFade();
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    if (this.outgoing) {
      this.outgoing.pause();
      this.outgoing = null;
    }
    if (this.remix) {
      this.remix.pause();
      this.remix = null;
    }
  }

  isSpectacle() {
    return this.spectacle;
  }

  playCaptureSfx(captured: string) {
    if (!this.spectacle) return;
    if (captured === "q") {
      this.duckBackground(0.08, 1800);
      if (!this.playBuffered(this.queenBuffer, 1.15)) {
        this.playPreloaded(this.queenSfx, 0.55, false);
      }
      return;
    }
    if (captured === "n") {
      this.playPreloaded(this.knightSfx, 0.18, false);
    }
  }

  /** Cue for move 31 Nf3 — Koń Rafał theme. */
  playKnightTheme() {
    this.duckBackground(0.14, 2800);
    this.playPreloaded(this.knightSfx, 0.38, false);
  }

  private ensureAudioCtx() {
    if (!this.audioCtx) {
      this.audioCtx = new AudioContext();
    }
    if (this.audioCtx.state === "suspended") {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private preloadSfx() {
    if (!this.queenSfx) this.queenSfx = this.makeSfx(SFX.queen);
    if (!this.knightSfx) this.knightSfx = this.makeSfx(SFX.knight);
    if (!this.queenBuffer) void this.loadQueenBuffer();
  }

  private preloadRemixes() {
    if (this.remixPreload.length === REMIXES.length) return;
    this.remixPreload = REMIXES.map((track) => {
      const audio = new Audio(track.src);
      audio.preload = "auto";
      audio.load();
      return audio;
    });
  }

  private async loadQueenBuffer() {
    try {
      const ctx = this.ensureAudioCtx();
      const res = await fetch(SFX.queen);
      const raw = await res.arrayBuffer();
      this.queenBuffer = await ctx.decodeAudioData(raw.slice(0));
    } catch {
      this.queenBuffer = null;
    }
  }

  private playBuffered(buffer: AudioBuffer | null, gainValue: number) {
    if (!buffer) return false;
    try {
      const ctx = this.ensureAudioCtx();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = gainValue;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
      return true;
    } catch {
      return false;
    }
  }

  private makeSfx(src: string) {
    const audio = new Audio(src);
    audio.preload = "auto";
    audio.load();
    return audio;
  }

  private playPreloaded(
    audio: HTMLAudioElement | null,
    volume: number,
    duckRemix: boolean,
  ) {
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = Math.min(1, Math.max(0, volume));
      if (duckRemix) this.duckBackground(0.08, 1600);
      void audio.play().catch(() => {
        const shot = new Audio(audio.src);
        shot.volume = audio.volume;
        void shot.play().catch(() => {});
      });
    } catch {
      /* ignore */
    }
  }

  private duckBackground(to: number, ms: number) {
    if (!this.remix) return;
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    const target = this.remixTargetVolume;
    this.remix.volume = to;
    this.duckTimer = window.setTimeout(() => {
      if (this.remix) this.remix.volume = target;
      this.duckTimer = null;
    }, ms);
  }

  private clearFade() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  /** Crossfade to remix index. `fromSilence` = first spectacle track. */
  private crossfadeTo(index: number, fromSilence: boolean) {
    if (index < 0 || index >= REMIXES.length) return;
    if (index === this.remixIndex && this.remix) return;

    this.clearFade();
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }

    if (this.outgoing) {
      this.outgoing.pause();
      this.outgoing = null;
    }

    const track = REMIXES[index];
    const startAt = track.startAt;
    const prev = this.remix;
    const next = new Audio(track.src);
    next.volume = 0;
    this.outgoing = prev;
    this.remix = next;
    this.remixIndex = index;

    const seekStart = () => {
      try {
        next.currentTime = startAt;
      } catch {
        /* ignore */
      }
    };

    if (startAt > 0) {
      next.loop = false;
      next.addEventListener("loadedmetadata", seekStart, { once: true });
      next.addEventListener("ended", () => {
        if (this.remix !== next) return;
        seekStart();
        void next.play().catch(() => {});
      });
    } else {
      next.loop = true;
    }

    const target = this.remixTargetVolume;
    const ms = fromSilence ? 900 : CROSSFADE_MS;
    const steps = Math.max(10, Math.round(ms / 40));
    let step = 0;

    seekStart();
    void next.play().catch(() => {});

    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const t = Math.min(1, step / steps);
      // ease-in-out-ish
      const curved = t * t * (3 - 2 * t);
      if (this.remix === next) {
        next.volume = target * curved;
      }
      if (prev) {
        prev.volume = target * (1 - curved);
      }
      if (step >= steps) {
        this.clearFade();
        if (prev) {
          prev.pause();
        }
        if (this.outgoing === prev) {
          this.outgoing = null;
        }
        if (this.remix === next) {
          next.volume = target;
        }
      }
    }, 40);
  }
}

export const showMedia = new ShowMedia();

const REEL = {
  kaczka: { src: "/media/teledysk/kaczka.mp4", label: "kaczka" },
  subway: { src: "/media/teledysk/subway.mp4", label: "subway" },
  joker: { src: "/media/teledysk/joker.mp4", label: "joker" },
  mentor: {
    src: "/media/teledysk/szachowy-mentor.mp4",
    label: "szachowy-mentor",
  },
  maklowicz: { src: "/media/teledysk/maklowicz.mp4", label: "maklowicz" },
  maklowicz2: {
    src: "/media/teledysk/maklowicz-delfiny.mp4",
    label: "maklowicz-delfiny",
  },
  boxdel: { src: "/media/teledysk/boxdel-coco.mp4", label: "boxdel-coco" },
} as const;

/** @deprecated kept for any stray imports */
export const REEL_VIDEOS = [
  REEL.kaczka,
  REEL.subway,
  REEL.joker,
  REEL.maklowicz,
  REEL.maklowicz2,
] as const;

export const PORTRAITS = [
  {
    src: "/media/zdjecia/byrne.webp",
    name: "Donald Byrne",
    role: "Białe",
    side: "left" as const,
  },
  {
    src: "/media/zdjecia/fischer.webp",
    name: "Bobby Fischer",
    role: "Czarne",
    side: "right" as const,
  },
] as const;

export type ShowReel = {
  kind: "video";
  src: string;
  label: string;
  side: "left" | "right";
};

function pair(
  left: { src: string; label: string },
  right: { src: string; label: string },
): ShowReel[] {
  return [
    { kind: "video", src: left.src, label: left.label, side: "left" },
    { kind: "video", src: right.src, label: right.label, side: "right" },
  ];
}

/**
 * Fixed spectacle reel sequence (no random rotation):
 * 1. Baba        → subway | kaczka
 * 2. Siebie (1/2) → makłowicz | makłowicz delfiny
 * 3. Siebie (2/2) → szachowy mentor | joker
 * 4. COCO         → boxdel coco | boxdel coco
 */
export function reelsForBeat(ply: number): ShowReel[] {
  const remix = remixIndexForPly(ply);

  if (remix === COCO_REMIX_INDEX) {
    return pair(REEL.boxdel, REEL.boxdel);
  }

  if (remix === 0) {
    return pair(REEL.subway, REEL.kaczka);
  }

  // remix 1 (Siebie zapytasz): split the third in half
  const span = Math.max(1, GAME_PLY_COUNT - SPECTACLE_AFTER_PLY);
  const third = span / REMIXES.length;
  const siebieStart = SPECTACLE_AFTER_PLY + third;
  const siebieMid = siebieStart + third / 2;

  if (ply < siebieMid) {
    return pair(REEL.maklowicz, REEL.maklowicz2);
  }

  return pair(REEL.mentor, REEL.joker);
}
