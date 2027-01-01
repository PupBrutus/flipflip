// Fosfora interlink: image changes on musical events (a kick, an onset, a
// beat, beat 1, a drop). No imports, so the tests in test/ can load this file
// directly with Node's TypeScript type stripping.
//
// Events are taken from Fosfora's values as they arrive, so they are
// reactive: they land after the sound by Fosfora's detection time plus the
// network, never early. For changes exactly on the beat use the BPM timing
// with "Time BPM changes by Fosfora's beat" instead.

export interface TriggerInfo {
  label: string;
  /** A level that fires when it rises through the threshold. */
  level?: string;
  /** A running count that fires when it goes up (Fosfora's 1-frame
   *  triggers are too short to catch at the rate it sends). */
  count?: string;
}

export const FOSFORA_TRIGGERS: Record<string, TriggerInfo> = {
  kick: { label: "Kick", level: "kick" },
  onset: { label: "Onset (any hit)", level: "onset" },
  beat: { label: "Beat", count: "beat_count" },
  downbeat: { label: "Beat 1 (downbeat)", count: "downbeat_count" },
  drop: { label: "Drop", count: "drop_count" },
};

/** A level must fall below this fraction of the threshold to fire again. */
const REARM_FRACTION = 0.7;

export class TriggerDetector {
  private kind: string;
  private threshold: number;
  private minGapMs: number;
  private armed = true;
  private lastCount?: number;
  private lastFire = -Infinity;

  constructor(kind: string, threshold: number, minGapMs: number) {
    this.kind = kind;
    this.threshold =
      Number.isFinite(threshold) && threshold > 0
        ? Math.min(1, threshold)
        : 0.5;
    this.minGapMs = Number.isFinite(minGapMs) ? Math.max(0, minGapMs) : 250;
  }

  /** Feed one Fosfora frame; true if the event happened in it. */
  push(at: number, audio: Record<string, number>): boolean {
    const info = FOSFORA_TRIGGERS[this.kind];
    if (!info) return false;
    let hit = false;
    if (info.level) {
      const v = audio[info.level];
      if (typeof v !== "number" || !Number.isFinite(v)) return false;
      if (this.armed && v >= this.threshold) {
        hit = true;
        this.armed = false;
      } else if (!this.armed && v < this.threshold * REARM_FRACTION) {
        this.armed = true;
      }
    } else if (info.count) {
      const c = audio[info.count];
      if (typeof c !== "number" || !Number.isFinite(c)) return false;
      // The first frame only sets the baseline; a count going down means
      // Fosfora restarted.
      hit = this.lastCount != null && c > this.lastCount;
      this.lastCount = c;
    }
    if (hit && at - this.lastFire >= this.minGapMs) {
      this.lastFire = at;
      return true;
    }
    return false;
  }
}
