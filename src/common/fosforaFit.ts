// Beat and bar clock fitted from Fosfora's OSC analysis. No imports, so the
// tests in test/ can load this file directly with Node's TypeScript type
// stripping.
//
// Fosfora sends, about 20-30 times a second and without timestamps, the phase
// of its beat grid (`beat_phase`, a 0..1 sawtooth per beat), the bar
// (`bar_phase` = (beat index + beat_phase) / meter, and `beat_in_bar` =
// index / meter), its tempo and whether it is locked. Its beat *count* only
// counts emitted beats, so it is not used: the beat position is rebuilt by
// unwrapping the phase sawtooth, and a straight line (beat = a + b * time) is
// fitted over the last few seconds of arrival times. That line gives the tempo
// and phase at any moment, between and ahead of samples.

export interface FosforaTick {
  /** Arrival time, epoch ms (performance.timeOrigin + performance.now()). */
  at: number;
  beatPhase: number;
  barPhase?: number;
  beatInBar?: number;
  bpm?: number;
  locked?: boolean;
}

export interface BeatFit {
  /** Fitted tempo, BPM. */
  tempo: number;
  /** Continuous beat position at `refAt`. Its integer part counts beats. */
  refBeat: number;
  refAt: number;
  /** Spread of the samples around the line, ms (robust sd). */
  residualMs: number;
  /** Time covered by the samples used, ms. */
  spanMs: number;
  samples: number;
  /**
   * A beat number that is a downbeat by Fosfora's bar detection (any
   * multiple of the quantum away from it is too), or undefined while there
   * is no stable bar yet.
   */
  barAnchor?: number;
  /** Fosfora's current meter (beats per bar), if known. */
  meter?: number;
}

export interface BeatTrackerOptions {
  /** Samples older than this are dropped from the fit. */
  windowMs?: number;
  /** A fit needs at least this much time covered. */
  minSpanMs?: number;
  /** A gap longer than this between samples restarts the fit. */
  maxGapMs?: number;
  /**
   * The phase is the median over this most recent stretch (ms). Short follows
   * Fosfora's grid closely; long averages more of the sampling jitter away.
   */
  phaseWindowMs?: number;
  /**
   * Bar votes older than this many ms are forgotten (the bar line follows
   * Fosfora only when it is consistent over this long).
   */
  barWindowMs?: number;
}

interface Sample {
  at: number;
  beat: number;
  bpm?: number;
}

const MAX_METER = 8;

/**
 * Which beat of the bar a tick is on, from Fosfora's bar fields, or null when
 * they are missing or don't agree with each other.
 */
export function beatIndexInBar(
  tick: FosforaTick,
): { index: number; meter: number } | null {
  const { barPhase, beatInBar, beatPhase } = tick;
  if (barPhase == null || beatInBar == null) {
    return null;
  }
  let best: { index: number; meter: number; err: number } | null = null;
  for (let meter = 2; meter <= MAX_METER; meter++) {
    const fromBar = barPhase * meter - beatPhase;
    const fromIndex = beatInBar * meter;
    const a = Math.round(fromBar);
    const b = Math.round(fromIndex);
    const err = Math.abs(fromBar - a) + Math.abs(fromIndex - b);
    if (((a % meter) + meter) % meter !== ((b % meter) + meter) % meter) {
      continue;
    }
    if (err < 0.12 && (best == null || err < best.err - 1e-6)) {
      best = { index: ((b % meter) + meter) % meter, meter, err };
    }
  }
  return best ? { index: best.index, meter: best.meter } : null;
}

export class BeatTracker {
  private windowMs: number;
  private minSpanMs: number;
  private maxGapMs: number;
  private barWindowMs: number;
  private phaseWindowMs: number;
  private samples: Sample[] = [];
  private last?: { at: number; phase: number; beat: number };
  private votes: Array<{ at: number; anchor: number; meter: number }> = [];
  private anchor?: number;
  private meter?: number;
  private cached?: BeatFit | null;

  constructor(options: BeatTrackerOptions = {}) {
    this.windowMs = options.windowMs ?? 6000;
    this.minSpanMs = options.minSpanMs ?? 1500;
    this.maxGapMs = options.maxGapMs ?? 1000;
    this.barWindowMs = options.barWindowMs ?? 10000;
    this.phaseWindowMs = options.phaseWindowMs ?? 2000;
  }

  reset() {
    this.samples = [];
    this.last = undefined;
    this.votes = [];
    this.anchor = undefined;
    this.meter = undefined;
    this.cached = undefined;
  }

  /** The tempo to expect between samples: the fit's, else Fosfora's. */
  private expectedTempo(tick: FosforaTick): number {
    const fit = this.cached ?? this.computeFit();
    if (fit) return fit.tempo;
    return tick.bpm && tick.bpm > 0 ? tick.bpm : 120;
  }

  push(tick: FosforaTick) {
    if (!Number.isFinite(tick.at) || !Number.isFinite(tick.beatPhase)) {
      return;
    }
    const phase = ((tick.beatPhase % 1) + 1) % 1;
    if (tick.locked === false) {
      // Unlocked: Fosfora's grid is provisional. Keep the beat numbering
      // going (so the bar survives a short dropout) but don't fit on it.
      this.samples = [];
      this.cached = undefined;
      this.last = undefined;
      return;
    }
    let beat: number;
    const prev = this.last;
    if (prev && tick.at > prev.at && tick.at - prev.at <= this.maxGapMs) {
      const expected = ((tick.at - prev.at) * this.expectedTempo(tick)) / 60000;
      const d = phase - prev.phase;
      const delta = d + Math.round(expected - d);
      if (Math.abs(delta - expected) > Math.max(0.25, expected * 0.35)) {
        // Fosfora's grid jumped (re-anchored): restart the line, keeping the
        // beat numbering as close as the new phase allows.
        beat = prev.beat + Math.round(expected - d) + d;
        this.samples = [];
      } else {
        beat = prev.beat + delta;
      }
    } else if (prev && tick.at > prev.at) {
      // A long gap: carry the numbering forward on the expected tempo.
      const predicted =
        prev.beat + ((tick.at - prev.at) * this.expectedTempo(tick)) / 60000;
      beat = Math.round(predicted - phase) + phase;
      this.samples = [];
    } else if (prev) {
      return; // out of order
    } else {
      beat = phase;
    }
    this.last = { at: tick.at, phase, beat };
    this.samples.push({
      at: tick.at,
      beat,
      bpm: tick.bpm && tick.bpm > 0 ? tick.bpm : undefined,
    });
    const cutoff = tick.at - this.windowMs;
    while (this.samples.length && this.samples[0].at < cutoff) {
      this.samples.shift();
    }
    this.cached = undefined;
    this.voteBar(tick, beat - phase);
  }

  private voteBar(tick: FosforaTick, beatNumber: number) {
    const inBar = beatIndexInBar(tick);
    const cutoff = tick.at - this.barWindowMs;
    while (this.votes.length && this.votes[0].at < cutoff) {
      this.votes.shift();
    }
    if (inBar) {
      this.votes.push({
        at: tick.at,
        anchor: Math.round(beatNumber) - inBar.index,
        meter: inBar.meter,
      });
    }
    if (this.votes.length < 8) {
      return;
    }
    // The meter and anchor most votes agree on. Anchors that differ by a
    // multiple of the meter are the same bar line.
    const meters = new Map<number, number>();
    for (const v of this.votes) meters.set(v.meter, (meters.get(v.meter) ?? 0) + 1);
    let meter = 4;
    let best = -1;
    for (const [m, n] of meters) {
      if (n > best) {
        best = n;
        meter = m;
      }
    }
    const counts = new Map<number, { n: number; anchor: number }>();
    for (const v of this.votes) {
      if (v.meter !== meter) continue;
      const key = ((v.anchor % meter) + meter) % meter;
      const c = counts.get(key);
      if (c) {
        c.n++;
        c.anchor = v.anchor;
      } else counts.set(key, { n: 1, anchor: v.anchor });
    }
    let top: { n: number; anchor: number } | undefined;
    let total = 0;
    for (const c of counts.values()) {
      total += c.n;
      if (!top || c.n > top.n) top = c;
    }
    if (!top) return;
    const share = top.n / total;
    const same =
      this.anchor != null &&
      this.meter === meter &&
      (((this.anchor - top.anchor) % meter) + meter) % meter === 0;
    // Hysteresis: a new bar line needs a clear majority of the window.
    if (this.anchor == null ? share >= 0.6 : !same && share >= 0.75) {
      this.anchor = top.anchor;
      this.meter = meter;
    }
  }

  fit(): BeatFit | null {
    if (this.cached === undefined) {
      this.cached = this.computeFit();
    }
    return this.cached;
  }

  private computeFit(): BeatFit | null {
    // Tempo: Fosfora's own (its tracker sees the audio; a line fitted to a
    // few seconds of jittery arrival times wanders more, measured on a real
    // feed). Phase: the median over the last couple of seconds, which
    // averages out when in its render frame each sample happened to leave.
    // A straight-line fit is the fallback when Fosfora sends no tempo.
    const s = this.samples;
    if (s.length < 10) return null;
    const span = s[s.length - 1].at - s[0].at;
    if (span < this.minSpanMs) return null;
    const ref = s[s.length - 1].at;
    const reported = s[s.length - 1].bpm;
    let perMs: number;
    if (reported && reported > 20 && reported < 400) {
      perMs = reported / 60000;
    } else {
      const line = fitLine(s, ref);
      if (!line) return null;
      perMs = line.b;
    }
    const tempo = perMs * 60000;
    if (!(tempo > 20 && tempo < 400)) return null;
    const recent = s.filter((p) => p.at >= ref - this.phaseWindowMs);
    const offsets = recent.map((p) => p.beat - perMs * (p.at - ref));
    const refBeat = median(offsets);
    const spread = median(offsets.map((o) => Math.abs(o - refBeat)));
    return {
      tempo,
      refBeat,
      refAt: ref,
      residualMs: (1.4826 * spread) / perMs,
      spanMs: span,
      samples: recent.length,
      barAnchor: this.anchor,
      meter: this.meter,
    };
  }
}

function fitLine(
  s: Sample[],
  ref: number,
): { a: number; b: number } | null {
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const p of s) {
    const x = p.at - ref;
    n++;
    sx += x;
    sy += p.beat;
    sxx += x * x;
    sxy += x * p.beat;
  }
  const den = n * sxx - sx * sx;
  if (n < 2 || den === 0) return null;
  const b = (n * sxy - sx * sy) / den;
  const a = (sy - b * sx) / n;
  return { a, b };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const v = [...values].sort((x, y) => x - y);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Continuous beat position at epoch time `t` (ms). */
export function fitBeatAt(fit: BeatFit, t: number): number {
  return fit.refBeat + ((t - fit.refAt) * fit.tempo) / 60000;
}

/**
 * Position inside FlipFlip's bar (0..quantum) at `t`. Beat 1 is Fosfora's
 * downbeat when it has a stable one, else wherever the fit started, moved by
 * `barOffset` beats ("Set beat 1").
 */
export function fitBarPhaseAt(
  fit: BeatFit,
  t: number,
  quantum: number,
  barOffset = 0,
): number {
  const beat = fitBeatAt(fit, t) - (fit.barAnchor ?? 0) - barOffset;
  return ((beat % quantum) + quantum) % quantum;
}
