import {
  bpmDelay as linkBpmDelay,
  bpmDuration as linkBpmDuration,
  isLinkActive,
  setLinkBeat1Now,
} from "./LinkClock";
import {
  fosforaTempo,
  isFosforaClockActive,
  msToNextFosforaDivision,
  setFosforaBeat1Now,
} from "./FosforaClock";

/**
 * Which clock BPM timing follows. Fosfora's beat (the Fosfora interlink),
 * when it is turned on and Fosfora is locked on a beat; otherwise Ableton
 * Link when that is on; otherwise the audio track's BPM, as before.
 *
 * Player components import their BPM timing from here; LinkClock and
 * FosforaClock don't know about each other.
 */

/** True when some live clock (Fosfora or Link) is driving BPM timing. */
export function isBeatClockActive(): boolean {
  return isFosforaClockActive() || isLinkActive();
}

/** Which clock drives BPM timing right now. */
export function beatClockSource(): "fosfora" | "link" | "audio" {
  if (isFosforaClockActive()) return "fosfora";
  if (isLinkActive()) return "link";
  return "audio";
}

/**
 * Delay until the next BPM-timed event, on the active clock's beat grid.
 * `multiplier` is the scene's BPM multiplier (events per beat).
 */
export function bpmDelay(multiplier: number, fallbackBPM?: number): number {
  if (isFosforaClockActive() && multiplier > 0) {
    return msToNextFosforaDivision(1 / multiplier);
  }
  return linkBpmDelay(multiplier, fallbackBPM);
}

/** Length of a BPM-timed animation (a fade, a pan...): one interval. */
export function bpmDuration(multiplier: number, fallbackBPM?: number): number {
  const tempo = isFosforaClockActive() ? fosforaTempo() : undefined;
  if (tempo && multiplier > 0) {
    const ms = 60000 / (tempo * multiplier);
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  }
  return linkBpmDuration(multiplier, fallbackBPM);
}

/** "Set beat 1" on whichever clock is driving timing. */
export function setBeat1Now(eventTimeStamp?: number) {
  if (isFosforaClockActive()) {
    setFosforaBeat1Now(eventTimeStamp);
  } else {
    setLinkBeat1Now(eventTimeStamp);
  }
}
