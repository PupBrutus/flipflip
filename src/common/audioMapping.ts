// Fosfora audio mappings: turn an analysis value into an amount of a visual
// effect on the player. No imports, so the tests in test/ can load this file
// directly with Node's TypeScript type stripping.

/** One mapping, saved on a scene (`Scene.audioMappings`). */
export interface AudioMapping {
  id: string;
  enabled: boolean;
  /** A key of AUDIO_SOURCES. */
  source: string;
  /** A key of AUDIO_TARGETS. */
  target: string;
  /** Effect amount when the source is 0 and when it is 1, in the target's unit. */
  min: number;
  max: number;
  /** Smoothing: time to rise and to fall most of the way, ms (0 = none). */
  attackMs: number;
  releaseMs: number;
  /** Shapes the response: <1 boosts small values, >1 keeps only peaks. */
  curve: number;
}

export interface AudioSourceInfo {
  label: string;
  /** Fosfora's address after /fosfora/audio/, for sources read directly. */
  osc?: string;
  /** Raw range of the OSC value, mapped onto 0..1. */
  range?: [number, number];
  /** True for the pulses FlipFlip makes itself from the beat clock. */
  pulse?: boolean;
}

/**
 * The values a mapping can follow. Most are Fosfora's, already 0..1. The
 * pulses are made here: they jump to 1 on each beat (or bar, or drop) and
 * decay, timed from the beat clock, so they can fire early to cover latency.
 */
export const AUDIO_SOURCES: Record<string, AudioSourceInfo> = {
  beatPulse: { label: "Beat pulse", pulse: true },
  barPulse: { label: "Bar pulse (beat 1)", pulse: true },
  dropPulse: { label: "Drop pulse", pulse: true },
  beatPhase: { label: "Beat ramp (0→1 each beat)", pulse: true },
  barPhase: { label: "Bar ramp (0→1 each bar)", pulse: true },
  rms: { label: "Level (RMS)", osc: "rms" },
  kick: { label: "Kick", osc: "kick" },
  onset: { label: "Onset (hits)", osc: "onset" },
  subBass: { label: "Sub bass", osc: "bands/sub_bass" },
  bass: { label: "Bass", osc: "bands/bass" },
  lowMid: { label: "Low mids", osc: "bands/low_mid" },
  mid: { label: "Mids", osc: "bands/mid" },
  upperMid: { label: "Upper mids", osc: "bands/upper_mid" },
  presence: { label: "Presence", osc: "bands/presence" },
  brilliance: { label: "Brilliance (highs)", osc: "bands/brilliance" },
  flux: { label: "Spectral flux", osc: "flux" },
  centroid: { label: "Brightness (centroid)", osc: "centroid" },
  loudness: { label: "Loudness (short-term)", osc: "loudness_s" },
  buildup: { label: "Build-up", osc: "buildup" },
  percussive: { label: "Percussive energy", osc: "percussive_energy" },
  harmonic: { label: "Harmonic energy", osc: "harmonic_energy" },
  stereoWidth: { label: "Stereo width", osc: "stereo_width" },
  pan: { label: "Pan (left→right)", osc: "pan", range: [-1, 1] },
};

export interface AudioTargetInfo {
  label: string;
  unit: string;
  /** How several mappings on one target combine. */
  combine: "add" | "multiply" | "max";
  /** The target's value with no mapping. */
  identity: number;
  /** Suggested amounts for a new mapping. */
  defaultMin: number;
  defaultMax: number;
  /** Allowed range for min and max. */
  limits: [number, number];
}

export const AUDIO_TARGETS: Record<string, AudioTargetInfo> = {
  zoom: {
    label: "Zoom",
    unit: "×",
    combine: "multiply",
    identity: 1,
    defaultMin: 1,
    defaultMax: 1.08,
    limits: [0.1, 4],
  },
  rotate: {
    label: "Rotate",
    unit: "°",
    combine: "add",
    identity: 0,
    defaultMin: 0,
    defaultMax: 5,
    limits: [-180, 180],
  },
  shiftX: {
    label: "Shift left/right",
    unit: "%",
    combine: "add",
    identity: 0,
    defaultMin: 0,
    defaultMax: 3,
    limits: [-50, 50],
  },
  shiftY: {
    label: "Shift up/down",
    unit: "%",
    combine: "add",
    identity: 0,
    defaultMin: 0,
    defaultMax: 3,
    limits: [-50, 50],
  },
  brightness: {
    label: "Brightness",
    unit: "×",
    combine: "multiply",
    identity: 1,
    defaultMin: 1,
    defaultMax: 1.6,
    limits: [0, 5],
  },
  contrast: {
    label: "Contrast",
    unit: "×",
    combine: "multiply",
    identity: 1,
    defaultMin: 1,
    defaultMax: 1.4,
    limits: [0, 5],
  },
  saturate: {
    label: "Saturation",
    unit: "×",
    combine: "multiply",
    identity: 1,
    defaultMin: 1,
    defaultMax: 2,
    limits: [0, 10],
  },
  hue: {
    label: "Hue shift",
    unit: "°",
    combine: "add",
    identity: 0,
    defaultMin: 0,
    defaultMax: 90,
    limits: [-360, 360],
  },
  blur: {
    label: "Blur",
    unit: "px",
    combine: "max",
    identity: 0,
    defaultMin: 0,
    defaultMax: 6,
    limits: [0, 50],
  },
  invert: {
    label: "Invert",
    unit: "",
    combine: "max",
    identity: 0,
    defaultMin: 0,
    defaultMax: 1,
    limits: [0, 1],
  },
  opacity: {
    label: "Opacity",
    unit: "×",
    combine: "multiply",
    identity: 1,
    defaultMin: 1,
    defaultMax: 0.4,
    limits: [0, 1],
  },
};

/** The look of the player for one frame, built from the targets. */
export type TargetValues = Record<string, number>;

export function newAudioMapping(id: string): AudioMapping {
  const t = AUDIO_TARGETS.zoom;
  return {
    id,
    enabled: true,
    source: "beatPulse",
    target: "zoom",
    min: t.defaultMin,
    max: t.defaultMax,
    attackMs: 0,
    releaseMs: 120,
    curve: 1,
  };
}

/** A source's raw OSC value mapped onto 0..1. */
export function normalizeSource(
  source: string,
  raw: number | undefined,
): number {
  const info = AUDIO_SOURCES[source];
  if (raw == null || !Number.isFinite(raw) || !info) return 0;
  const [lo, hi] = info.range ?? [0, 1];
  return clamp01((raw - lo) / (hi - lo));
}

/**
 * A pulse that is 1 at `beatsSince` = 0 and decays to about 5 % after
 * `decayBeats`. `beatsSince` is how far past the last beat (or bar) we are.
 */
export function pulse(beatsSince: number, decayBeats: number): number {
  if (!(beatsSince >= 0) || !(decayBeats > 0)) return 0;
  return Math.exp((-3 * beatsSince) / decayBeats);
}

/**
 * One-pole smoothing towards `target` over `dtMs`, with separate rise and
 * fall times (ms to cover ~95 % of a step).
 */
export function smooth(
  current: number,
  target: number,
  dtMs: number,
  attackMs: number,
  releaseMs: number,
): number {
  const tau = target > current ? attackMs : releaseMs;
  if (!(tau > 0) || !(dtMs > 0)) return target;
  const k = 1 - Math.exp((-3 * dtMs) / tau);
  return current + (target - current) * k;
}

/** The effect amount for a smoothed 0..1 source value. */
export function mapValue(m: AudioMapping, value: number): number {
  const curve = m.curve > 0 && Number.isFinite(m.curve) ? m.curve : 1;
  const shaped = Math.pow(clamp01(value), curve);
  const info = AUDIO_TARGETS[m.target];
  const [lo, hi] = info ? info.limits : [-Infinity, Infinity];
  const amount = m.min + (m.max - m.min) * shaped;
  return Math.min(hi, Math.max(lo, amount));
}

/** Combine each mapping's amount into one value per target. */
export function combineTargets(
  amounts: Array<{ target: string; amount: number }>,
): TargetValues {
  const out: TargetValues = {};
  for (const { target, amount } of amounts) {
    const info = AUDIO_TARGETS[target];
    if (!info || !Number.isFinite(amount)) continue;
    const prev = out[target];
    if (prev == null) {
      out[target] = amount;
    } else if (info.combine === "add") {
      out[target] = prev + amount;
    } else if (info.combine === "multiply") {
      out[target] = prev * amount;
    } else {
      out[target] = Math.max(prev, amount);
    }
  }
  return out;
}

/** CSS for the player wrapper from the combined target values. */
export function targetsToStyle(v: TargetValues): {
  transform: string;
  filter: string;
  opacity: string;
} {
  const get = (k: string) => v[k] ?? AUDIO_TARGETS[k].identity;
  const transform = [
    `translate(${get("shiftX")}%, ${get("shiftY")}%)`,
    `rotate(${get("rotate")}deg)`,
    `scale(${get("zoom")})`,
  ].join(" ");
  const filter = [
    `brightness(${get("brightness")})`,
    `contrast(${get("contrast")})`,
    `saturate(${get("saturate")})`,
    `hue-rotate(${get("hue")}deg)`,
    `blur(${get("blur")}px)`,
    `invert(${get("invert")})`,
  ].join(" ");
  return { transform, filter, opacity: String(get("opacity")) };
}

/** Defensive copy of saved mappings: drops unknown sources and targets. */
export function sanitizeMappings(input: unknown): AudioMapping[] {
  if (!Array.isArray(input)) return [];
  const out: AudioMapping[] = [];
  for (const m of input) {
    if (!m || typeof m !== "object") continue;
    const r = m as Record<string, unknown>;
    const source = String(r.source);
    const target = String(r.target);
    if (!AUDIO_SOURCES[source] || !AUDIO_TARGETS[target]) continue;
    const num = (x: unknown, d: number) =>
      typeof x === "number" && Number.isFinite(x) ? x : d;
    const t = AUDIO_TARGETS[target];
    out.push({
      id: String(r.id ?? Math.random().toString(36).slice(2)),
      enabled: r.enabled !== false,
      source,
      target,
      min: num(r.min, t.defaultMin),
      max: num(r.max, t.defaultMax),
      attackMs: Math.max(0, num(r.attackMs, 0)),
      releaseMs: Math.max(0, num(r.releaseMs, 120)),
      curve: num(r.curve, 1) > 0 ? num(r.curve, 1) : 1,
    });
  }
  return out;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
