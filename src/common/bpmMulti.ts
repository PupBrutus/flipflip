// BPM multipliers as musical, power-of-two steps.
//
// A stored multiplier is an exponent: the timing runs at BPM x 2^value, so
// -6..4 is 1/64x .. 16x. 1x is one change per beat; 1/4x is one per bar in
// 4/4; 1/64x is one per 16 bars; 16x is sixteen per beat. Because every step
// is a power of two, intervals always divide (or are whole multiples of) a
// 4/4 bar, which keeps them on the Ableton Link beat grid.
//
// Earlier data stored the multiplier x10 (10 = 1x, range 0.1x..10x); see
// migrateBPMMultis. No imports, so test/ can load this file directly.

export const BPM_MULTI_MIN = -6;
export const BPM_MULTI_MAX = 4;
export const BPM_MULTI_DEFAULT = 0;

/** Marks data whose BPM multipliers are exponents (version 2). */
export const BPM_MULTI_FORMAT = 2;

/** Scene (and default-scene) fields holding a BPM multiplier. */
export const SCENE_BPM_MULTI_KEYS = [
  "timingBPMMulti",
  "backForthBPMMulti",
  "transBPMMulti",
  "fadeBPMMulti",
  "slideBPMMulti",
  "strobeBPMMulti",
  "strobeDelayBPMMulti",
  "fadeIOBPMMulti",
  "fadeIODelayBPMMulti",
  "panBPMMulti",
  "videoBPMMulti",
];

/** Audio fields holding a BPM multiplier. */
export const AUDIO_BPM_MULTI_KEYS = ["tickBPMMulti"];

function clampExponent(value: number): number {
  if (!Number.isFinite(value)) {
    return BPM_MULTI_DEFAULT;
  }
  return Math.max(BPM_MULTI_MIN, Math.min(BPM_MULTI_MAX, Math.round(value)));
}

/** The factor to multiply the BPM by: 2^exponent. */
export function bpmMultiFactor(exponent: number): number {
  return Math.pow(2, clampExponent(exponent));
}

/** "1/4x", "1x", "16x". */
export function bpmMultiLabel(exponent: number): string {
  const e = clampExponent(exponent);
  return e >= 0 ? `${Math.pow(2, e)}x` : `1/${Math.pow(2, -e)}x`;
}

/** Slider marks; every other step is labelled so the labels fit. */
export const BPM_MULTI_MARKS = Array.from(
  { length: BPM_MULTI_MAX - BPM_MULTI_MIN + 1 },
  (_, i) => {
    const value = BPM_MULTI_MIN + i;
    return { value, label: value % 2 == 0 ? bpmMultiLabel(value) : undefined };
  },
);

/**
 * Scene fields that, before the x10 format, could hold the oldest encoding
 * (<= 0). Upstream FlipFlip converted those with -(value - 2); kept as is.
 */
export const OLDEST_SCENE_BPM_MULTI_KEYS = [
  "timingBPMMulti",
  "transBPMMulti",
  "fadeBPMMulti",
  "strobeBPMMulti",
  "strobeDelayBPMMulti",
];

/**
 * Upstream's oldest-encoding step for scenes, applied only to keys the old
 * data actually holds: fields filled from this fork's defaults are already
 * exponents, and 0 (1x) must not be turned into 2 (4x).
 */
export function normalizeOldestSceneBPMMultis(
  target: Record<string, unknown>,
  source: Record<string, unknown> | undefined | null,
) {
  if (source == null || source.bpmMultiFormat === BPM_MULTI_FORMAT) {
    return;
  }
  for (const key of OLDEST_SCENE_BPM_MULTI_KEYS) {
    const value = target[key];
    if (
      typeof source[key] === "number" &&
      typeof value === "number" &&
      value <= 0
    ) {
      target[key] = -1 * (value - 2);
    }
  }
}

/**
 * Upstream's audio tick slider (-8..10) showed values <= 0 as 1/(2 - value)x
 * (0 = 1/2x, -8 = 1/10x). Turns those into the matching x10 value (5, 1) so
 * migrateBPMMultis then picks the nearest exponent. Old data only.
 */
export function normalizeOldAudioBPMMultis(
  target: Record<string, unknown>,
  source: Record<string, unknown> | undefined | null,
) {
  if (source == null || source.bpmMultiFormat === BPM_MULTI_FORMAT) {
    return;
  }
  for (const key of AUDIO_BPM_MULTI_KEYS) {
    const value = target[key];
    if (
      typeof source[key] === "number" &&
      typeof value === "number" &&
      value <= 0
    ) {
      target[key] = 10 / (2 - value);
    }
  }
}

/** Converts an old x10 multiplier (10 = 1x) to the nearest exponent. */
export function legacyBPMMultiToExponent(value: number): number {
  if (!(value > 0)) {
    return BPM_MULTI_DEFAULT;
  }
  return clampExponent(Math.log2(value / 10));
}

/**
 * Converts `target`'s multiplier fields to exponents, once.
 *
 * `source` is the raw object the target was built from (stored data, an
 * import, a backup). Data without the format marker is old data, but only the
 * keys it actually contains are converted: fields the target got from its own
 * defaults are already exponents. Afterwards the target carries the marker.
 */
export function migrateBPMMultis(
  target: Record<string, unknown>,
  source: Record<string, unknown> | undefined | null,
  keys: string[],
) {
  if (source != null && source.bpmMultiFormat !== BPM_MULTI_FORMAT) {
    for (const key of keys) {
      if (typeof source[key] === "number" && typeof target[key] === "number") {
        target[key] = legacyBPMMultiToExponent(target[key] as number);
      }
    }
  }
  target.bpmMultiFormat = BPM_MULTI_FORMAT;
}

/**
 * Reads a multiplier from a copied effects string. Those strings carry no
 * version, so values outside the exponent range can only be old x10 values
 * (1x was 10) and are converted. Old 0.1x-0.4x (1-4) can't be told apart from
 * exponents and are read as exponents.
 */
export function parseEffectBPMMulti(text: string): number {
  const value = Number.parseInt(text, 10);
  if (!Number.isFinite(value)) {
    return BPM_MULTI_DEFAULT;
  }
  if (value > BPM_MULTI_MAX || value < BPM_MULTI_MIN) {
    return legacyBPMMultiToExponent(value);
  }
  return value;
}
