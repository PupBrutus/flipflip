// Pure beat-grid math for Ableton Link sync. No imports, so the tests in
// test/ can load this file directly with Node's TypeScript type stripping.

/**
 * Beats from position (`phase` in the bar, `beat` on the timeline) to the next
 * point on a grid of `intervalBeats`, skipping any point closer than
 * `minGapFraction` of an interval.
 *
 * Intervals that fit in a bar (`intervalBeats <= quantum`) are laid out from
 * the bar's downbeat, and the downbeat is always a grid point, so peers that
 * share a quantum agree on them. Longer intervals count from this peer's beat
 * 0, because Link aligns peers only modulo the quantum.
 */
export function beatsToNextGridPoint(
  phase: number,
  beat: number,
  quantum: number,
  intervalBeats: number,
  minGapFraction = 0.25,
): number {
  if (!(intervalBeats > 0) || !(quantum > 0)) {
    return 0;
  }
  const minGap = intervalBeats * minGapFraction;
  if (intervalBeats <= quantum) {
    let next = Math.ceil((phase + minGap) / intervalBeats) * intervalBeats;
    if (next > quantum) {
      next = quantum; // the next downbeat
    }
    let delta = next - phase;
    if (delta < minGap) {
      // The downbeat is too close: go to the first grid point of the next bar.
      delta += intervalBeats;
    }
    return delta;
  }
  return Math.ceil((beat + minGap) / intervalBeats) * intervalBeats - beat;
}
