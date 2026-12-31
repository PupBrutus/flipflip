import LinkState from "../../common/LinkState";
import { beatsToNextGridPoint } from "../../common/linkGrid";

/**
 * The renderer's view of the Ableton Link session.
 *
 * The main process samples Link and pushes a LinkState to every window; this
 * module keeps the latest one and extrapolates the beat from it, so player
 * components can ask, without IPC, "what is the tempo?" and "how long until the
 * next grid point?".
 *
 * When Link is off (or the native addon is missing) every helper falls back to
 * the BPM FlipFlip already used: the current audio track's BPM.
 */

// Ignore grid points closer than this fraction of an interval: a timer that
// fires a hair early must not trigger a second event on the same grid point.
const MIN_GAP_FRACTION = 0.25;

let state: LinkState | undefined;
let leadMs = 0;
let initialized = false;
const listeners = new Set<(state: LinkState) => void>();

function now(): number {
  return performance.timeOrigin + performance.now();
}

function update(next: LinkState) {
  state = next;
  for (const listener of listeners) {
    listener(next);
  }
}

/** Start listening for session updates. Safe to call more than once. */
export function initLinkClock() {
  if (initialized || !window.ipc?.onLinkState) {
    return;
  }
  initialized = true;
  window.ipc.onLinkState(update);
  window.ipc.linkGetState().then((initial) => {
    // A pushed update may already have arrived; keep the newer one.
    if (!state || initial.at > state.at) {
      update(initial);
    }
  });
}

/** Subscribe to session updates (for UI); returns an unsubscribe function. */
export function onLinkStateChange(listener: (state: LinkState) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getLinkState(): LinkState | undefined {
  return state;
}

/** How early (ms) beat-synced changes fire, to cover output latency. */
export function setLinkLeadMs(ms: number) {
  leadMs = Number.isFinite(ms) ? Math.max(0, Math.min(1000, ms)) : 0;
}

/**
 * "Set beat 1": make this moment beat 1 of FlipFlip's bar grid (for a session
 * whose beat 1 isn't the music's). Only FlipFlip's grid moves.
 */
export function setLinkBeat1Now(eventTimeStamp?: number) {
  // An input event's timeStamp is on the performance.now() clock: use it, so
  // the tap counts from the click or key press, not from this handler.
  const at =
    eventTimeStamp != null && eventTimeStamp > 0
      ? performance.timeOrigin + eventTimeStamp
      : now();
  window.ipc?.linkSetBeat1?.(at);
}

/** Undo "Set beat 1": follow the Link session's own beat 1 again. */
export function resetLinkBeat1() {
  window.ipc?.linkResetBeat1?.();
}

/** True when FlipFlip is in a Link session and should follow it. */
export function isLinkActive(): boolean {
  return !!state && state.available && state.enabled && state.tempo > 0;
}

/** Bar position (0..quantum) at epoch time `t` (ms). */
export function linkPhaseAt(t: number): number {
  if (!state) {
    return 0;
  }
  const beats = ((t - state.at) * state.tempo) / 60000;
  const q = state.quantum;
  return (((state.phase + beats) % q) + q) % q;
}

/** Beat position on this peer's timeline at epoch time `t` (ms). */
export function linkBeatAt(t: number): number {
  if (!state) {
    return 0;
  }
  return state.beat + ((t - state.at) * state.tempo) / 60000;
}

/**
 * Milliseconds from now until the next point on a grid of `intervalBeats`,
 * shifted `leadMs` early.
 *
 * Intervals that fit in a bar are laid out from the bar's downbeat (Link's
 * phase), so they line up with every other peer, and the downbeat itself is
 * always a grid point. Longer intervals use this peer's beat count; Link only
 * aligns peers modulo the quantum, so those can't be shared exactly.
 */
export function msToNextLinkDivision(intervalBeats: number): number {
  if (!state || !(intervalBeats > 0) || !(state.tempo > 0)) {
    return 0;
  }
  // Evaluate the grid at the time the change would be seen, not now.
  const t = now() + leadMs;
  const deltaBeats = beatsToNextGridPoint(
    linkPhaseAt(t),
    linkBeatAt(t),
    state.quantum,
    intervalBeats,
    MIN_GAP_FRACTION,
  );
  return (deltaBeats * 60000) / state.tempo;
}

/** The tempo to use for BPM timing: Link's when active, else `fallback`. */
export function effectiveBPM(fallback?: number): number | undefined {
  return isLinkActive() ? state?.tempo : fallback;
}

/**
 * Delay until the next BPM-timed event (an image change, a strobe pulse...).
 * With Link active it lands on the shared beat grid; otherwise it is one
 * interval at `fallbackBPM`, as before. `multiplier` is the scene's BPM
 * multiplier (events per beat).
 */
export function bpmDelay(multiplier: number, fallbackBPM?: number): number {
  if (isLinkActive() && multiplier > 0) {
    return msToNextLinkDivision(1 / multiplier);
  }
  return intervalMs(multiplier, fallbackBPM ?? 60);
}

/**
 * One interval at `bpm`, or 0 when there is no usable tempo (an audio track
 * whose BPM is unset is 0, which would give Infinity and fire timers at
 * once). Callers treat 0 as "can't work this out" and use their default.
 */
function intervalMs(multiplier: number, bpm: number): number {
  const ms = 60000 / (bpm * multiplier);
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

/** Length of a BPM-timed animation (a fade, a pan...): one interval. */
export function bpmDuration(multiplier: number, fallbackBPM?: number): number {
  return intervalMs(multiplier, effectiveBPM(fallbackBPM) ?? 60);
}
