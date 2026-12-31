// Run with `yarn test` (Node 23.6+ loads the .ts file by stripping its types).
import { test } from "node:test";
import assert from "node:assert/strict";

import { beatsToNextGridPoint } from "../src/common/linkGrid.ts";

const near = (actual, expected, msg) =>
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${msg}: ${actual} != ${expected}`,
  );

test("one-beat grid in 4/4 goes to the next beat", () => {
  near(beatsToNextGridPoint(0.5, 0.5, 4, 1), 0.5, "mid beat");
  near(beatsToNextGridPoint(3.5, 7.5, 4, 1), 0.5, "last beat to downbeat");
});

test("a grid point closer than the minimum gap is skipped", () => {
  // 0.1 beat before beat 1: a timer that fired early for beat 1 must not
  // fire again for beat 1, so the next point is beat 2.
  near(beatsToNextGridPoint(0.9, 0.9, 4, 1), 1.1, "skip beat 1");
  near(beatsToNextGridPoint(0.999, 0.999, 4, 1), 1.001, "early timer");
});

test("half-beat grid", () => {
  near(beatsToNextGridPoint(1.2, 1.2, 4, 0.5), 0.3, "to 1.5");
});

test("intervals that do not divide the bar restart on the downbeat", () => {
  // Grid of 3 in 4/4: points at 0 and 3 in every bar.
  near(beatsToNextGridPoint(2, 2, 4, 3), 1, "to beat 3");
  near(beatsToNextGridPoint(3.1, 3.1, 4, 3), 0.9, "to the downbeat");
  // Downbeat only 0.5 away (< 0.75 gap): next bar's beat 3.
  near(beatsToNextGridPoint(3.5, 3.5, 4, 3), 3.5, "skip the close downbeat");
});

test("two-beat grid near the bar end lands on beat 2 of the next bar", () => {
  near(beatsToNextGridPoint(3.9, 3.9, 4, 2), 2.1, "skip close downbeat");
});

test("intervals longer than a bar count timeline beats", () => {
  near(beatsToNextGridPoint(1, 13, 4, 8), 3, "to beat 16");
});

test("invalid input gives 0", () => {
  assert.equal(beatsToNextGridPoint(1, 1, 4, 0), 0);
  assert.equal(beatsToNextGridPoint(1, 1, 0, 1), 0);
  assert.equal(beatsToNextGridPoint(1, 1, 4, NaN), 0);
});

test("a jittery timer chain stays on the grid with no doubles or skips", () => {
  const quantum = 4;
  for (const interval of [0.25, 0.5, 1, 2, 3, 4, 8]) {
    let beat = 0.37; // first scheduling mid-beat
    const fired = [];
    for (let i = 0; i < 200; i++) {
      const delta = beatsToNextGridPoint(
        beat % quantum,
        beat,
        quantum,
        interval,
      );
      // The timer fires within ±2% of an interval of its target.
      const jitter = Math.sin(i * 12.9898) * 0.02 * interval;
      beat += delta + jitter;
      fired.push(beat - jitter); // the grid point it was aiming at
    }
    for (let i = 1; i < fired.length; i++) {
      const gap = fired[i] - fired[i - 1];
      const ok =
        interval <= quantum
          ? // inside a bar: one interval, or a shorter hop to the downbeat
            gap > interval * 0.25 - 1e-9 && gap < interval + 1e-9
          : Math.abs(gap - interval) < 1e-9;
      assert.ok(ok, `interval ${interval}: gap ${gap} at step ${i}`);
    }
  }
});
