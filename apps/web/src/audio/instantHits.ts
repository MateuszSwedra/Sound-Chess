/**
 * Zero-latency piece hits in the browser.
 * - river: soft piano/hollow family (matches Sonic Pi bed)
 * - spectacle: brighter, snappier hits once Baba na rowerze starts
 */

export type HitMode = "river" | "spectacle";

function midiToHz(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12);
}

class InstantHits {
  private ctx: AudioContext | null = null;
  private mode: HitMode = "river";

  arm() {
    this.ensure();
  }

  setMode(mode: HitMode) {
    this.mode = mode;
  }

  playMove(fromMidi: number, toMidi: number, piece: number, color: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const pan = color === 0 ? -0.28 : 0.28;
    const lively = this.mode === "spectacle";
    const amp = lively ? 0.2 + piece * 0.02 : 0.14 + piece * 0.014;

    this.note(ctx, toMidi, amp, lively ? 0.38 : 0.7, pan, 0, lively);
    this.note(ctx, fromMidi, amp * 0.32, lively ? 0.22 : 0.4, pan, 0, lively);

    if (piece === 2) {
      this.note(ctx, toMidi + 7, amp * 0.2, lively ? 0.28 : 0.55, -pan * 0.4, 0.01, lively);
    }
    if (piece === 3) {
      this.note(ctx, toMidi + 12, amp * 0.16, lively ? 0.32 : 0.7, pan * 0.45, 0.015, lively);
    }
    if (piece === 4) {
      this.note(ctx, toMidi - 7, amp * 0.3, lively ? 0.3 : 0.55, pan * 0.55, 0, lively);
    }
    if (piece === 5) {
      this.note(ctx, toMidi + 4, amp * 0.24, lively ? 0.35 : 0.65, pan * 0.4, 0.01, lively);
      this.note(ctx, toMidi + 7, amp * 0.14, lively ? 0.4 : 0.8, -pan * 0.3, 0.02, lively);
    }
    if (piece === 6 && !lively) {
      this.note(ctx, toMidi, amp * 0.2, 0.95, 0, 0.02, false);
    }
  }

  playCapture(toMidi: number, piece: number, color: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const pan = color === 0 ? -0.22 : 0.22;
    const lively = this.mode === "spectacle";
    const amp = lively ? 0.26 + piece * 0.015 : 0.18 + piece * 0.012;

    this.note(ctx, toMidi, amp, lively ? 0.35 : 0.55, pan, 0, lively);
    this.note(ctx, toMidi + 12, amp * 0.22, lively ? 0.22 : 0.35, pan * 0.5, 0, lively);
    this.note(ctx, toMidi - 5, amp * 0.38, lively ? 0.28 : 0.4, -pan, 0.035, lively);
    this.note(ctx, toMidi - 8, amp * 0.24, lively ? 0.35 : 0.5, -pan, 0.08, lively);
  }

  playCastle(side: number, color: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const root = color === 0 ? 57 : 45;
    const intervals = side === 1 ? [0, 4, 7, 12] : [0, 3, 7, 10];
    const pan = color === 0 ? -0.28 : 0.28;
    const lively = this.mode === "spectacle";
    intervals.forEach((iv, i) => {
      this.note(
        ctx,
        root + iv,
        lively ? 0.18 : 0.13,
        lively ? 0.4 : 0.7,
        pan,
        i * (lively ? 0.06 : 0.09),
        lively,
      );
    });
  }

  playCheck(color: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    const pan = color === 0 ? -0.2 : 0.2;
    const lively = this.mode === "spectacle";
    this.note(ctx, 69, lively ? 0.24 : 0.16, lively ? 0.28 : 0.45, pan, 0, lively);
    this.note(ctx, 76, lively ? 0.2 : 0.14, lively ? 0.32 : 0.55, pan, lively ? 0.05 : 0.07, lively);
  }

  playMate() {
    const ctx = this.ensure();
    if (!ctx) return;
    const lively = this.mode === "spectacle";
    this.note(ctx, 45, lively ? 0.28 : 0.2, 0.95, 0, 0, lively);
    this.note(ctx, 52, lively ? 0.22 : 0.16, 0.9, 0, 0.1, lively);
    this.note(ctx, 57, lively ? 0.22 : 0.16, 1.0, 0, 0.2, lively);
    this.note(ctx, 69, lively ? 0.16 : 0.12, 1.15, 0, 0.32, lively);
  }

  private ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private note(
    ctx: AudioContext,
    midi: number,
    amp: number,
    release: number,
    pan: number,
    delay: number,
    lively: boolean,
  ) {
    const t0 = ctx.currentTime + delay;
    const freq = midiToHz(midi);
    const master = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const filter = ctx.createBiquadFilter();

    filter.type = "lowpass";
    filter.Q.value = lively ? 0.7 : 0.85;
    filter.frequency.setValueAtTime(lively ? 5200 : 2100, t0);
    if (!lively) {
      filter.frequency.exponentialRampToValueAtTime(1400, t0 + release * 0.7);
    }

    panner.pan.value = Math.max(-1, Math.min(1, pan));

    // Fundamental — sine (river piano body) or brighter triangle (spectacle)
    const fund = ctx.createOscillator();
    fund.type = lively ? "triangle" : "sine";
    fund.frequency.value = freq;

    // Soft partial — triangle / light square for colour
    const partial = ctx.createOscillator();
    partial.type = lively ? "square" : "triangle";
    partial.frequency.value = freq * (lively ? 2 : 2);
    const partialGain = ctx.createGain();
    partialGain.gain.value = lively ? 0.14 : 0.22;

    // Tiny 3rd partial for river hollow warmth
    const air = ctx.createOscillator();
    air.type = "sine";
    air.frequency.value = freq * (lively ? 3 : 3.01);
    const airGain = ctx.createGain();
    airGain.gain.value = lively ? 0.05 : 0.1;

    const attack = lively ? 0.004 : 0.018;
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(Math.max(0.0001, amp), t0 + attack);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + release);

    fund.connect(filter);
    partial.connect(partialGain);
    partialGain.connect(filter);
    air.connect(airGain);
    airGain.connect(filter);
    filter.connect(master);
    master.connect(panner);
    panner.connect(ctx.destination);

    fund.start(t0);
    partial.start(t0);
    air.start(t0);
    const stopAt = t0 + release + 0.06;
    fund.stop(stopAt);
    partial.stop(stopAt);
    air.stop(stopAt);
  }
}

export const instantHits = new InstantHits();
