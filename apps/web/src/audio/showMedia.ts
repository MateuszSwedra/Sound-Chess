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

class ShowMedia {
  private remix: HTMLAudioElement | null = null;
  private remixIndex = 0;
  private remixTargetVolume = 0.42;
  private spectacle = false;
  private queenSfx: HTMLAudioElement | null = null;
  private knightSfx: HTMLAudioElement | null = null;
  private duckTimer: number | null = null;
  private audioCtx: AudioContext | null = null;
  private queenBuffer: AudioBuffer | null = null;

  /** Unlock audio + preload SFX — no remix yet (phase 1). */
  arm() {
    this.ensureAudioCtx();
    this.preloadSfx();
  }

  /** Phase 2: Call Me Maybe + material SFX enabled. */
  enterSpectacle() {
    this.arm();
    this.spectacle = true;
    this.remixIndex = 0;
    this.playRemix(0, true);
  }

  stop() {
    this.spectacle = false;
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    if (this.remix) {
      this.remix.pause();
      this.remix = null;
    }
  }

  isSpectacle() {
    return this.spectacle;
  }

  /** Next background remix — only in spectacle phase (rook capture). */
  nextRemix() {
    if (!this.spectacle) return;
    this.remixIndex = (this.remixIndex + 1) % REMIXES.length;
    this.playRemix(this.remixIndex, false);
  }

  playCaptureSfx(captured: string) {
    if (!this.spectacle) return;
    if (captured === "q") {
      this.duckBackground(0.06, 1800);
      if (!this.playBuffered(this.queenBuffer, 3.2)) {
        this.playPreloaded(this.queenSfx, 1, false);
      }
      return;
    }
    if (captured === "n") {
      this.playPreloaded(this.knightSfx, 0.28, false);
    }
  }

  /** Cue for move 31 Nf3 — Koń Rafał theme. */
  playKnightTheme() {
    this.duckBackground(0.12, 2800);
    this.playPreloaded(this.knightSfx, 0.85, false);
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
    this.remix.volume = to;
    this.duckTimer = window.setTimeout(() => {
      if (this.remix) this.remix.volume = this.remixTargetVolume;
      this.duckTimer = null;
    }, ms);
  }

  private playRemix(index: number, fromStart: boolean) {
    const src = REMIXES[index];
    if (this.remix) {
      this.remix.pause();
      this.remix = null;
    }
    const audio = new Audio(src);
    audio.loop = true;
    audio.volume = this.remixTargetVolume;
    this.remix = audio;
    if (!fromStart) {
      audio.volume = 0;
      void audio.play().then(() => {
        const target = this.remixTargetVolume;
        const steps = 12;
        let step = 0;
        const id = window.setInterval(() => {
          step += 1;
          if (this.remix !== audio) {
            window.clearInterval(id);
            return;
          }
          audio.volume = Math.min(target, (target * step) / steps);
          if (step >= steps) window.clearInterval(id);
        }, 40);
      });
      return;
    }
    void audio.play().catch(() => {});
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

/** After this many plies (one before Bxb6), spectacle phase begins. */
export const SPECTACLE_AFTER_PLY = 34;

/** Script index of White's 31. Nf3 (e1→f3). */
export const KNIGHT_THEME_SCRIPT_INDEX = 60;
