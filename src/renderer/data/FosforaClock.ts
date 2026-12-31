import { FosforaFrame, FosforaStatus } from "../../common/FosforaState";
import {
  BeatFit,
  BeatTracker,
  fitBarPhaseAt,
  fitBeatAt,
} from "../../common/fosforaFit";
import { beatsToNextGridPoint } from "../../common/linkGrid";

/**
 * The renderer's view of Fosfora's audio analysis (the Fosfora interlink).
 *
 * The main process listens for Fosfora's OSC output and sends every window
 * one frame per analysis tick. Here the frames feed a BeatTracker (tempo,
 * beat and bar from Fosfora's beat tracker, i.e. from the music it hears),
 * and the latest values are kept for audio mappings.
 *
 * Kept apart from LinkClock: BeatClock picks which clock BPM timing uses.
 */

// Ignore grid points closer than this fraction of an interval (as LinkClock).
const MIN_GAP_FRACTION = 0.25;
// Without a frame for this long, Fosfora counts as gone.
const STALE_MS = 750;
// A fit noisier than this isn't trusted for timing.
const MAX_RESIDUAL_MS = 60;

export interface FosforaClockOptions {
  /** Use Fosfora's beat for BPM timing (instead of Link or the audio file). */
  clock: boolean;
  /** Fire beat-synced changes this many ms early. */
  leadMs: number;
  /** Beats per bar for FlipFlip's grid. */
  quantum: number;
  /** Take beat 1 from Fosfora's downbeat detection. */
  followBar: boolean;
}

let options: FosforaClockOptions = {
  clock: false,
  leadMs: 0,
  quantum: 4,
  followBar: true,
};
let tracker = new BeatTracker();
let latest: FosforaFrame | undefined;
let status: FosforaStatus | undefined;
let barOffset = 0;
let lastDropCount: number | undefined;
let lastDropAt = 0;
let initialized = false;
const frameListeners = new Set<(frame: FosforaFrame) => void>();
const statusListeners = new Set<(status: FosforaStatus) => void>();

function now(): number {
  return performance.timeOrigin + performance.now();
}

function onFrame(frame: FosforaFrame) {
  latest = frame;
  const a = frame.audio;
  if (a.beat_phase != null) {
    tracker.push({
      at: frame.at,
      beatPhase: a.beat_phase,
      barPhase: a.bar_phase,
      beatInBar: a.beat_in_bar,
      bpm: a.bpm,
      locked: a.beat_locked == null ? undefined : a.beat_locked > 0.5,
    });
  }
  // A drop: Fosfora's running count went up (its 1-frame trigger is too
  // short to catch reliably at the rate it sends).
  if (a.drop_count != null) {
    if (lastDropCount != null && a.drop_count > lastDropCount) {
      lastDropAt = frame.at;
    }
    lastDropCount = a.drop_count;
  }
  for (const listener of frameListeners) {
    listener(frame);
  }
}

/** Start listening for frames from the main process. Safe to call twice. */
export function initFosforaClock() {
  if (initialized || !window.ipc?.onFosforaFrame) {
    return;
  }
  initialized = true;
  window.ipc.onFosforaFrame(onFrame);
  window.ipc.onFosforaStatus((s) => {
    status = s;
    for (const listener of statusListeners) listener(s);
  });
  window.ipc.fosforaGetStatus().then((s) => {
    status = status ?? s;
  });
}

export function setFosforaClockOptions(next: Partial<FosforaClockOptions>) {
  const lead = Number(next.leadMs ?? options.leadMs);
  const quantum = Number(next.quantum ?? options.quantum);
  options = {
    clock: !!(next.clock ?? options.clock),
    leadMs: Number.isFinite(lead) ? Math.max(0, Math.min(1000, lead)) : 0,
    quantum:
      Number.isFinite(quantum) && quantum >= 1 && quantum <= 16 ? quantum : 4,
    followBar: !!(next.followBar ?? options.followBar),
  };
}

export function onFosforaFrame(listener: (frame: FosforaFrame) => void) {
  frameListeners.add(listener);
  return () => frameListeners.delete(listener);
}

export function onFosforaStatus(listener: (status: FosforaStatus) => void) {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function getFosforaStatus(): FosforaStatus | undefined {
  return status;
}

export function getLatestFosforaFrame(): FosforaFrame | undefined {
  return latest;
}

/** The fit, if Fosfora is being heard and locked on a beat. */
export function getFosforaFit(): BeatFit | null {
  if (!latest || now() - latest.at > STALE_MS) {
    return null;
  }
  return tracker.fit();
}

/** True while Fosfora's beat is usable for timing (any clock setting). */
export function isFosforaBeatReady(): boolean {
  const fit = getFosforaFit();
  return !!fit && fit.residualMs <= MAX_RESIDUAL_MS;
}

/** True when BPM timing should follow Fosfora's beat. */
export function isFosforaClockActive(): boolean {
  return options.clock && isFosforaBeatReady();
}

export function fosforaTempo(): number | undefined {
  return getFosforaFit()?.tempo;
}

/** Continuous beat position at epoch time `t` (ms). */
export function fosforaBeatAt(t: number): number {
  const fit = getFosforaFit();
  return fit ? fitBeatAt(fit, t) : 0;
}

/** Bar position (0..quantum) at epoch time `t` (ms). */
export function fosforaPhaseAt(t: number): number {
  const fit = getFosforaFit();
  if (!fit) return 0;
  const f = options.followBar ? fit : { ...fit, barAnchor: undefined };
  return fitBarPhaseAt(f, t, options.quantum, barOffset);
}

export function fosforaQuantum(): number {
  return options.quantum;
}

/** "Set beat 1" for the Fosfora clock: this moment becomes beat 1. */
export function setFosforaBeat1Now(eventTimeStamp?: number) {
  const at =
    eventTimeStamp != null && eventTimeStamp > 0
      ? performance.timeOrigin + eventTimeStamp
      : now();
  const fit = getFosforaFit();
  if (!fit) return;
  // Position in the bar without the offset, at the tap.
  const f = options.followBar ? fit : { ...fit, barAnchor: undefined };
  const q = options.quantum;
  const raw = fitBarPhaseAt(f, at, q, 0);
  // Round to the nearest beat: a tap is a beat, not a fraction of one.
  barOffset = ((Math.round(raw) % q) + q) % q;
}

export function resetFosforaBeat1() {
  barOffset = 0;
}

export function fosforaBarOffset(): number {
  return barOffset;
}

/** Forget the beat history (e.g. when the listener is turned off). */
export function resetFosforaClock() {
  tracker = new BeatTracker();
  latest = undefined;
  lastDropCount = undefined;
  lastDropAt = 0;
}

/**
 * Milliseconds from now until the next point on a grid of `intervalBeats`,
 * shifted `leadMs` early (the same contract as LinkClock's).
 */
export function msToNextFosforaDivision(intervalBeats: number): number {
  const fit = getFosforaFit();
  if (!fit || !(intervalBeats > 0)) {
    return 0;
  }
  const t = now() + options.leadMs;
  const deltaBeats = beatsToNextGridPoint(
    fosforaPhaseAt(t),
    fosforaBeatAt(t),
    options.quantum,
    intervalBeats,
    MIN_GAP_FRACTION,
  );
  return (deltaBeats * 60000) / fit.tempo;
}

/**
 * Where the music is for audio mappings, at `t` shifted by the lead: beats
 * since the last beat and the last bar, and since the last drop.
 */
export function fosforaPulsePositions(t: number): {
  sinceBeat: number;
  sinceBar: number;
  sinceDrop: number;
  barLength: number;
} | null {
  const fit = getFosforaFit();
  if (!fit) return null;
  const at = t + options.leadMs;
  const beat = fitBeatAt(fit, at);
  return {
    sinceBeat: beat - Math.floor(beat),
    sinceBar: fosforaPhaseAt(at),
    sinceDrop:
      lastDropAt > 0 ? ((t - lastDropAt) * fit.tempo) / 60000 : Infinity,
    barLength: options.quantum,
  };
}
