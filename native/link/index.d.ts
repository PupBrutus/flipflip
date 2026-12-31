export interface LinkNativeState {
  /** Whether this process has joined the Link session. */
  enabled: boolean;
  /** Other Link apps in the session (not counting this one). */
  peers: number;
  /** Session tempo in BPM. */
  tempo: number;
  /** Beat position on this peer's timeline, sampled now. */
  beat: number;
  /** Position inside the bar, 0..quantum, sampled at the same instant. */
  phase: number;
  /** Session transport state (only meaningful with start/stop sync). */
  playing: boolean;
}

export function enable(enabled: boolean): void;
export function setTempo(bpm: number): void;
export function state(quantum: number): LinkNativeState;
