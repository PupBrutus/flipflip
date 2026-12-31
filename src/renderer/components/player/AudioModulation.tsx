import * as React from "react";

import {
  AUDIO_SOURCES,
  AudioMapping,
  combineTargets,
  mapValue,
  normalizeSource,
  pulse,
  sanitizeMappings,
  smooth,
  targetsToStyle,
} from "../../../common/audioMapping";
import { FosforaFrame } from "../../../common/FosforaState";
import {
  fosforaPulsePositions,
  getLatestFosforaFrame,
} from "../../data/FosforaClock";

// Fosfora counts as gone after this long without a frame: every source
// falls to 0 (each mapping eases back to its "min" amount).
const STALE_MS = 750;
// How fast the made-up pulses decay, in beats (before the mapping's own
// smoothing): a beat pulse is gone after half a beat, a bar pulse after one
// beat, a drop pulse after a bar.
const BEAT_PULSE_BEATS = 0.5;
const BAR_PULSE_BEATS = 1;
const DROP_PULSE_BEATS = 4;

function sourceValue(
  source: string,
  frame: FosforaFrame | undefined,
  t: number,
): number {
  const info = AUDIO_SOURCES[source];
  if (!info || !frame || t - frame.at > STALE_MS) {
    return 0;
  }
  if (!info.pulse) {
    return normalizeSource(source, frame.audio[info.osc ?? ""]);
  }
  const pos = fosforaPulsePositions(t);
  if (!pos) return 0;
  switch (source) {
    case "beatPulse":
      return pulse(pos.sinceBeat, BEAT_PULSE_BEATS);
    case "barPulse":
      return pulse(pos.sinceBar, BAR_PULSE_BEATS);
    case "dropPulse":
      return pulse(pos.sinceDrop, DROP_PULSE_BEATS);
    case "beatPhase":
      return pos.sinceBeat;
    case "barPhase":
      return pos.sinceBar / pos.barLength;
    default:
      return 0;
  }
}

interface AudioModulationProps {
  mappings?: AudioMapping[];
  children?: React.ReactNode;
}

/**
 * The Fosfora interlink's effect layer: a full-size wrapper around the
 * player's picture whose transform, filter and opacity follow the scene's
 * audio mappings, updated every display frame. With no enabled mappings it
 * is a plain wrapper and nothing runs.
 */
export default function AudioModulation(props: AudioModulationProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const active = React.useMemo(
    () => sanitizeMappings(props.mappings).filter((m) => m.enabled),
    [props.mappings],
  );

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const clear = () => {
      el.style.transform = "";
      el.style.filter = "";
      el.style.opacity = "";
    };
    if (active.length === 0) {
      clear();
      return;
    }
    const levels = new Map<string, number>();
    let last = performance.now();
    let raf = 0;
    const tick = () => {
      const p = performance.now();
      const dt = Math.min(250, p - last);
      last = p;
      const t = performance.timeOrigin + p;
      const frame = getLatestFosforaFrame();
      const amounts = active.map((m) => {
        const raw = sourceValue(m.source, frame, t);
        const level = smooth(
          levels.get(m.id) ?? 0,
          raw,
          dt,
          m.attackMs,
          m.releaseMs,
        );
        levels.set(m.id, level);
        return { target: m.target, amount: mapValue(m, level) };
      });
      const css = targetsToStyle(combineTargets(amounts));
      el.style.transform = css.transform;
      el.style.filter = css.filter;
      el.style.opacity = css.opacity;
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      clear();
    };
  }, [active]);

  return (
    <div
      ref={ref}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        transformOrigin: "50% 50%",
        willChange: active.length ? "transform, filter, opacity" : undefined,
      }}
    >
      {props.children}
    </div>
  );
}
