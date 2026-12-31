import { BrowserWindow } from "electron";

import { IPC } from "../common/const";
import LinkState, { LinkOptions } from "../common/LinkState";
import { applyBarOffset, barOffsetForTap } from "../common/linkGrid";

type LinkNative = typeof import("flipflip-link-native");

// How often the session is sampled. Renderers extrapolate between samples, so
// this only bounds how quickly a tempo change or a new peer shows up.
const POLL_MS = 50;
// Push at least this often even if nothing changed, so renderers can re-anchor.
const KEEPALIVE_MS = 1000;

const DEFAULT_QUANTUM = 4;

let native: LinkNative | undefined;
let loadError: string | undefined;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  native = require("flipflip-link-native") as LinkNative;
} catch (e) {
  loadError = e instanceof Error ? e.message : String(e);
  console.warn("Ableton Link is unavailable:", loadError);
}

let options: LinkOptions = { enabled: false, quantum: DEFAULT_QUANTUM };
let timer: ReturnType<typeof setInterval> | undefined;
let last: LinkState | undefined;
let lastSentAt = 0;
// "Set beat 1": beats to move FlipFlip's own bar grid by. Kept until reset or
// until FlipFlip quits; the Link session itself is never changed.
let barOffset = 0;

function now(): number {
  return performance.timeOrigin + performance.now();
}

function clampQuantum(q: number): number {
  return Number.isFinite(q) && q >= 1 && q <= 16 ? q : DEFAULT_QUANTUM;
}

export function getLinkState(): LinkState {
  if (!native) {
    return {
      available: false,
      error: loadError,
      enabled: false,
      peers: 0,
      tempo: 120,
      beat: 0,
      phase: 0,
      quantum: options.quantum,
      barOffset: 0,
      playing: false,
      at: now(),
    };
  }
  const s = native.state(options.quantum);
  const shifted = applyBarOffset(s.phase, s.beat, options.quantum, barOffset);
  return {
    available: true,
    enabled: s.enabled,
    peers: s.peers,
    tempo: s.tempo,
    beat: shifted.beat,
    phase: shifted.phase,
    quantum: options.quantum,
    barOffset,
    playing: s.playing,
    at: now(),
  };
}

/**
 * Make `tapAt` (epoch ms, the clock LinkState.at uses) beat 1 of FlipFlip's
 * bar grid. A stopgap for a session whose beat 1 isn't the music's.
 */
export function setBeat1(tapAt: number) {
  if (!native || !options.enabled) {
    return;
  }
  const s = native.state(options.quantum);
  if (!s.enabled || !(s.tempo > 0)) {
    return;
  }
  const t = Number.isFinite(tapAt) ? tapAt : now();
  barOffset = barOffsetForTap(s.phase, now(), s.tempo, t, options.quantum);
  broadcast(getLinkState());
}

/** Back to the Link session's own beat 1. */
export function resetBeat1() {
  barOffset = 0;
  broadcast(getLinkState());
}

function broadcast(state: LinkState) {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) {
      window.webContents.send(IPC.linkState, state);
    }
  }
  last = state;
  lastSentAt = state.at;
}

function poll() {
  const state = getLinkState();
  const changed =
    !last ||
    last.enabled !== state.enabled ||
    last.peers !== state.peers ||
    last.quantum !== state.quantum ||
    last.barOffset !== state.barOffset ||
    Math.abs(last.tempo - state.tempo) > 1e-6;
  if (changed || state.at - lastSentAt >= KEEPALIVE_MS) {
    broadcast(state);
  }
}

/** Join or leave the Link session; called whenever the settings change. */
export function configureLink(next: LinkOptions) {
  options = {
    enabled: !!next?.enabled,
    quantum: clampQuantum(Number(next?.quantum)),
  };
  if (!options.enabled) {
    barOffset = 0;
  }
  if (!native) {
    broadcast(getLinkState());
    return;
  }
  native.enable(options.enabled);
  if (options.enabled && !timer) {
    timer = setInterval(poll, POLL_MS);
  } else if (!options.enabled && timer) {
    clearInterval(timer);
    timer = undefined;
  }
  broadcast(getLinkState());
}

export function releaseLink() {
  if (timer) {
    clearInterval(timer);
    timer = undefined;
  }
  native?.enable(false);
}
