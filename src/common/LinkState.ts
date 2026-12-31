/**
 * A snapshot of the Ableton Link session, sent from the main process to every
 * window. `at` is when it was sampled, in epoch milliseconds from
 * `performance.timeOrigin + performance.now()`, a clock that the main and
 * renderer processes share, so a renderer can extrapolate the beat position
 * from it.
 */
export default interface LinkState {
  /** The native Link addon loaded. If false, `error` says why. */
  available: boolean;
  error?: string;
  /** FlipFlip has joined the Link session. */
  enabled: boolean;
  /** Other Link apps in the session. */
  peers: number;
  tempo: number;
  /** Beat on this peer's timeline at `at`. */
  beat: number;
  /** Position inside the bar (0..quantum) at `at`. */
  phase: number;
  quantum: number;
  playing: boolean;
  at: number;
}

export interface LinkOptions {
  enabled: boolean;
  quantum: number;
}
