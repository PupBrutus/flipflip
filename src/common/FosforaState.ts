/**
 * Fosfora interlink: what the main process sends the windows. Separate from
 * Ableton Link (LinkState): Fosfora is listened to over OSC and nothing is
 * sent back to it.
 */

/** One analysis tick from Fosfora (all the OSC messages of one frame). */
export interface FosforaFrame {
  /**
   * When the tick arrived (or its bundle time tag, if Fosfora sent one), in
   * epoch ms from performance.timeOrigin + performance.now(), the clock the
   * main process and the windows share.
   */
  at: number;
  /** Fosfora's /fosfora/audio/* values, keyed by the address after audio/. */
  audio: Record<string, number>;
  /** Fosfora's current effect name (/fosfora/state/effect), if sent. */
  effect?: string;
}

export interface FosforaStatus {
  enabled: boolean;
  /** The UDP port is open. */
  listening: boolean;
  port: number;
  error?: string;
  /** Address of the last sender heard. */
  from?: string;
  /** Ticks per second over the last couple of seconds. */
  rate: number;
  /** When the last tick arrived (epoch ms), or 0. */
  lastAt: number;
  /** Packets dropped because they came from another address. */
  ignored: number;
}

export interface FosforaOptions {
  enabled: boolean;
  port: number;
  /** Only accept packets from this IP address; empty accepts any sender. */
  allowFrom: string;
}
