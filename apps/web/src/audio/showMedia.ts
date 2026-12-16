const REMIXES = [
  "/media/remixy/call-me-maybe.mp3",
  "/media/remixy/siebie-zapytasz.mp3",
  "/media/remixy/szklanki.mp3",
] as const;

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

  /** Phase 2: Call Me Maybe + material SFX enabled. */
  enterSpectacle() {
    this.arm();
    this.spectacle = true;
    this.crossfadeTo(0, true);
  }

  /**
   * Keep remix aligned with ply — equal thirds after spectacle start.
   * Call Me Maybe → Siebie zapytasz → Szklanki, with crossfade.
   */
  syncRemixForPly(ply: number) {
    if (!this.spectacle) return;
    const next = remixIndexForPly(ply);
    if (next === this.remixIndex) return;
    this.crossfadeTo(next, false);
  }

  /**
   * End of party — fade remix out so Sonic Pi river can return.
   * Leaves UI spectacle flags alone; stops further remix sync.
   */
  fadeOutRemix(ms = 2200) {
    this.spectacle = false;
    this.remixIndex = -1;
    this.clearFade();
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }

    const prev = this.remix;
    const out = this.outgoing;
    this.outgoing = null;
    this.remix = null;

    if (!prev && !out) return;

    const startVol = prev?.volume ?? this.remixTargetVolume;
    const steps = Math.max(10, Math.round(ms / 40));
    let step = 0;

    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const t = Math.min(1, step / steps);
      const curved = t * t * (3 - 2 * t);
      const vol = startVol * (1 - curved);
      if (prev) prev.volume = vol;
      if (out) out.volume = Math.min(out.volume, vol);
      if (step >= steps) {
        this.clearFade();
        if (prev) prev.pause();
        if (out) out.pause();
      }
    }, 40);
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
    this.remixPreload = REMIXES.map((src) => {
      const audio = new Audio(src);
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

    const prev = this.remix;
    const next = new Audio(REMIXES[index]);
    next.loop = true;
    next.volume = 0;
    this.outgoing = prev;
    this.remix = next;
    this.remixIndex = index;

    const target = this.remixTargetVolume;
    const ms = fromSilence ? 900 : CROSSFADE_MS;
    const steps = Math.max(10, Math.round(ms / 40));
    let step = 0;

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

export const REEL_VIDEOS = [
  { src: "/media/teledysk/kaczka.mp4", label: "kaczka", side: "left" as const },
  { src: "/media/teledysk/subway.mp4", label: "subway", side: "right" as const },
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
