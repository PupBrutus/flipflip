import { test } from "node:test";
import assert from "node:assert/strict";

import {
  BPM_MULTI_FORMAT,
  BPM_MULTI_MARKS,
  bpmMultiFactor,
  bpmMultiLabel,
  legacyBPMMultiToExponent,
  AUDIO_BPM_MULTI_KEYS,
  migrateBPMMultis,
  normalizeOldAudioBPMMultis,
  normalizeOldestSceneBPMMultis,
  parseEffectBPMMulti,
  SCENE_BPM_MULTI_KEYS,
} from "../src/common/bpmMulti.ts";

test("exponents map to powers of two from 1/64x to 16x", () => {
  assert.equal(bpmMultiFactor(0), 1);
  assert.equal(bpmMultiFactor(-2), 0.25);
  assert.equal(bpmMultiFactor(-6), 1 / 64);
  assert.equal(bpmMultiFactor(4), 16);
  // Out of range and junk are clamped / defaulted.
  assert.equal(bpmMultiFactor(9), 16);
  assert.equal(bpmMultiFactor(-9), 1 / 64);
  assert.equal(bpmMultiFactor(NaN), 1);
});

test("labels", () => {
  assert.equal(bpmMultiLabel(-6), "1/64x");
  assert.equal(bpmMultiLabel(-1), "1/2x");
  assert.equal(bpmMultiLabel(0), "1x");
  assert.equal(bpmMultiLabel(4), "16x");
});

test("slider marks cover every step, labelling every other one", () => {
  assert.deepEqual(
    BPM_MULTI_MARKS.map((m) => m.value),
    [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4],
  );
  assert.deepEqual(
    BPM_MULTI_MARKS.filter((m) => m.label).map((m) => m.label),
    ["1/64x", "1/16x", "1/4x", "1x", "4x", "16x"],
  );
});

test("old x10 values convert to the nearest musical step", () => {
  assert.equal(legacyBPMMultiToExponent(10), 0); // 1x
  assert.equal(legacyBPMMultiToExponent(5), -1); // 0.5x
  assert.equal(legacyBPMMultiToExponent(20), 1); // 2x
  assert.equal(legacyBPMMultiToExponent(40), 2); // 4x
  assert.equal(legacyBPMMultiToExponent(100), 3); // 10x -> 8x
  assert.equal(legacyBPMMultiToExponent(1), -3); // 0.1x -> 1/8x
  assert.equal(legacyBPMMultiToExponent(15), 1); // 1.5x -> 2x (log2 1.5 = 0.58)
  assert.equal(legacyBPMMultiToExponent(0), 0);
});

test("old data converts the keys it contains, once", () => {
  const keys = ["timingBPMMulti", "fadeBPMMulti"];
  const raw = { timingBPMMulti: 20, name: "old" };
  // The target got fadeBPMMulti from its (exponent) defaults.
  const target = { ...raw, fadeBPMMulti: -2 };
  migrateBPMMultis(target, raw, keys);
  assert.equal(target.timingBPMMulti, 1);
  assert.equal(target.fadeBPMMulti, -2, "default left alone");
  assert.equal(target.bpmMultiFormat, BPM_MULTI_FORMAT);

  // Loading it again must not convert again.
  const again = { ...target };
  migrateBPMMultis(again, { ...target }, keys);
  assert.equal(again.timingBPMMulti, 1);
});

test("current data and new objects are untouched", () => {
  const keys = ["timingBPMMulti"];
  const current = { timingBPMMulti: -4, bpmMultiFormat: BPM_MULTI_FORMAT };
  migrateBPMMultis(current, { ...current }, keys);
  assert.equal(current.timingBPMMulti, -4);

  const fresh = { timingBPMMulti: 0 };
  migrateBPMMultis(fresh, { name: "partial init" }, keys);
  assert.equal(fresh.timingBPMMulti, 0);
  migrateBPMMultis(fresh, undefined, keys);
  assert.equal(fresh.timingBPMMulti, 0);
  assert.equal(fresh.bpmMultiFormat, BPM_MULTI_FORMAT);
});

test("effects strings: exponents pass, old x10 values convert", () => {
  assert.equal(parseEffectBPMMulti("-3"), -3);
  assert.equal(parseEffectBPMMulti("4"), 4);
  assert.equal(parseEffectBPMMulti("10"), 0);
  assert.equal(parseEffectBPMMulti("50"), 2);
  assert.equal(parseEffectBPMMulti("x"), 0);
});

test("the video part multiplier is a scene BPM multiplier and is migrated", () => {
  assert.ok(SCENE_BPM_MULTI_KEYS.includes("videoBPMMulti"));
  // New scenes get the exponent default (-2 = 1/4x, one bar in 4/4) and
  // keep it: only keys present in old data are converted.
  const scene = { videoBPMMulti: -2 };
  migrateBPMMultis(scene, { timingBPMMulti: 10 }, SCENE_BPM_MULTI_KEYS);
  assert.equal(scene.videoBPMMulti, -2);
  assert.equal(bpmMultiLabel(scene.videoBPMMulti), "1/4x");
});

test("oldest scene encoding only touches keys present in the old data", () => {
  // A partial legacy scene: timingBPMMulti missing, so the fork default (0 =
  // 1x) must stay 0 and not become 2 (4x).
  const source = { fadeBPMMulti: 0 };
  const scene = { timingBPMMulti: 0, fadeBPMMulti: 0 };
  normalizeOldestSceneBPMMultis(scene, source);
  migrateBPMMultis(scene, source, SCENE_BPM_MULTI_KEYS);
  assert.equal(scene.timingBPMMulti, 0);
  // Present and <= 0: upstream's -(v - 2) step, then x10 -> exponent.
  assert.equal(scene.fadeBPMMulti, legacyBPMMultiToExponent(2));
  // Current data is never touched (exponents can be negative).
  const current = { timingBPMMulti: -3 };
  normalizeOldestSceneBPMMultis(current, {
    timingBPMMulti: -3,
    bpmMultiFormat: BPM_MULTI_FORMAT,
  });
  assert.equal(current.timingBPMMulti, -3);
});

test("old audio tick values <= 0 keep their fractional meaning", () => {
  const convert = (value) => {
    const audio = { tickBPMMulti: value };
    const source = { tickBPMMulti: value };
    normalizeOldAudioBPMMultis(audio, source);
    migrateBPMMultis(audio, source, AUDIO_BPM_MULTI_KEYS);
    return audio.tickBPMMulti;
  };
  assert.equal(convert(0), -1); // 1/2x
  assert.equal(convert(-2), -2); // 1/4x
  assert.equal(convert(-8), -3); // 1/10x -> nearest, 1/8x
  assert.equal(convert(10), 0); // x10 1x unchanged
  assert.equal(convert(20), 1); // 2x
});
