// Run with `yarn test` (Node 23.6+ loads the .ts files by stripping types).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { decodeOsc, encodeOsc } from "../src/common/osc.ts";
import {
  BeatTracker,
  beatIndexInBar,
  fitBarPhaseAt,
  fitBeatAt,
} from "../src/common/fosforaFit.ts";
import {
  combineTargets,
  mapValue,
  newAudioMapping,
  normalizeSource,
  pulse,
  sanitizeMappings,
  smooth,
  targetsToStyle,
} from "../src/common/audioMapping.ts";

// ---------- OSC ----------

test("decodes a float message as Fosfora sends it", () => {
  const msgs = decodeOsc(encodeOsc("/fosfora/audio/beat_phase", [0.4375]));
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].address, "/fosfora/audio/beat_phase");
  assert.equal(msgs[0].args[0], 0.4375);
  assert.equal(msgs[0].timeTag, undefined);
});

test("decodes int and string arguments", () => {
  const [i] = decodeOsc(encodeOsc("/fosfora/state/layer", [3], "i"));
  assert.deepEqual(i.args, [3]);
  const [s] = decodeOsc(encodeOsc("/fosfora/state/effect", ["Reliquary"]));
  assert.deepEqual(s.args, ["Reliquary"]);
});

test("unpacks a bundle and keeps its time tag", () => {
  const a = encodeOsc("/fosfora/audio/rms", [0.5]);
  const b = encodeOsc("/fosfora/audio/kick", [0.25]);
  const at = Date.UTC(2026, 11, 31, 12, 0, 0) + 250;
  const secs = Math.floor(at / 1000) + 2208988800;
  const frac = Math.round(((at % 1000) / 1000) * 2 ** 32);
  const head = [..."#bundle"].map((c) => c.charCodeAt(0)).concat([0]);
  const dv = new DataView(new ArrayBuffer(8));
  dv.setUint32(0, secs);
  dv.setUint32(4, frac);
  const size = (n) => {
    const d = new DataView(new ArrayBuffer(4));
    d.setInt32(0, n);
    return [...new Uint8Array(d.buffer)];
  };
  const bytes = Uint8Array.from([
    ...head,
    ...new Uint8Array(dv.buffer),
    ...size(a.length),
    ...a,
    ...size(b.length),
    ...b,
  ]);
  const msgs = decodeOsc(bytes);
  assert.deepEqual(
    msgs.map((m) => m.address),
    ["/fosfora/audio/rms", "/fosfora/audio/kick"],
  );
  assert.ok(
    Math.abs(msgs[0].timeTag - at) < 0.01,
    `${msgs[0].timeTag} vs ${at}`,
  );
});

test("drops malformed packets instead of throwing", () => {
  assert.deepEqual(decodeOsc(new Uint8Array([1, 2, 3])), []);
  assert.deepEqual(decodeOsc(new Uint8Array(0)), []);
  const good = encodeOsc("/x", [1]);
  assert.deepEqual(decodeOsc(good.slice(0, good.length - 2)), []);
  // Unknown argument type: can't be sized, so the message is dropped.
  assert.deepEqual(decodeOsc(encodeOsc("/x", [1], "b")), []);
});

// ---------- bar fields ----------

test("reads the beat of the bar and the meter from Fosfora's bar fields", () => {
  // 4/4, third beat (index 2), 40 % through it.
  assert.deepEqual(
    beatIndexInBar({
      at: 0,
      beatPhase: 0.4,
      barPhase: (2 + 0.4) / 4,
      beatInBar: 2 / 4,
    }),
    { index: 2, meter: 4 },
  );
  // 3/4, second beat.
  assert.deepEqual(
    beatIndexInBar({
      at: 0,
      beatPhase: 0.7,
      barPhase: (1 + 0.7) / 3,
      beatInBar: 1 / 3,
    }),
    { index: 1, meter: 3 },
  );
  assert.equal(beatIndexInBar({ at: 0, beatPhase: 0.5 }), null);
});

// ---------- beat tracker on synthetic feeds ----------

/** Ticks of a steady grid, with irregular frame gaps and arrival jitter. */
function synth({
  bpm,
  seconds,
  jitterMs = 0,
  phase0 = 0,
  meter = 4,
  seed = 1,
  from = 0,
}) {
  let rnd = seed;
  const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const ticks = [];
  for (let t = from; t < from + seconds * 1000;) {
    const beats = phase0 + (t * bpm) / 60000;
    const idx = Math.floor(beats) % meter;
    const ph = beats - Math.floor(beats);
    ticks.push({
      at: t + rand() * jitterMs,
      beatPhase: ph,
      barPhase: (idx + ph) / meter,
      beatInBar: idx / meter,
      bpm,
      locked: true,
    });
    t += rand() < 0.1 ? 83 : 34; // Fosfora's measured frame pacing
  }
  return ticks;
}

test("tracks a steady grid: tempo, phase and beat 1", () => {
  const tr = new BeatTracker();
  const ticks = synth({ bpm: 100, seconds: 12, phase0: 0.3 });
  for (const t of ticks) tr.push(t);
  const fit = tr.fit();
  assert.ok(fit, "fit");
  assert.ok(Math.abs(fit.tempo - 100) < 1e-6);
  const now = 12000;
  const truth = 0.3 + (now * 100) / 60000;
  const errMs = ((fitBeatAt(fit, now) - truth) * 60000) / 100;
  assert.ok(Math.abs(errMs) < 1, `phase error ${errMs} ms`);
  // Bar: the synthetic downbeats are where (0.3 + beats) is a multiple of 4.
  const bar = fitBarPhaseAt(fit, now, 4);
  const truthBar = truth % 4;
  assert.ok(Math.abs(bar - truthBar) < 0.02, `bar ${bar} vs ${truthBar}`);
});

test("arrival jitter is averaged out", () => {
  const tr = new BeatTracker();
  for (const t of synth({ bpm: 128, seconds: 10, jitterMs: 40, seed: 7 }))
    tr.push(t);
  const fit = tr.fit();
  // Jitter only ever delays a sample: the median lands about half of it late.
  const now = 10000;
  const errMs = ((fitBeatAt(fit, now) - (now * 128) / 60000) * 60000) / 128;
  assert.ok(errMs < 0 && errMs > -30, `phase error ${errMs} ms`);
  assert.ok(fit.residualMs < 25, `residual ${fit.residualMs}`);
});

test("needs enough history, and unlock drops the fit", () => {
  const tr = new BeatTracker();
  const ticks = synth({ bpm: 120, seconds: 3 });
  for (const t of ticks.slice(0, 20)) tr.push(t);
  assert.equal(tr.fit(), null, "under 1.5 s of samples");
  for (const t of ticks.slice(20)) tr.push(t);
  assert.ok(tr.fit());
  tr.push({ ...ticks[ticks.length - 1], at: 3100, locked: false });
  assert.equal(tr.fit(), null, "unlocked");
});

test("a jump in Fosfora's grid restarts the fit on the new phase", () => {
  const tr = new BeatTracker();
  for (const t of synth({ bpm: 120, seconds: 6 })) tr.push(t);
  // Fosfora re-anchors a third of a beat later.
  for (const t of synth({ bpm: 120, seconds: 4, phase0: 0.33, from: 6000 }))
    tr.push(t);
  const fit = tr.fit();
  const now = 10000;
  const want = 0.33 + (now * 120) / 60000;
  const frac = (x) => x - Math.floor(x);
  let e = frac(fitBeatAt(fit, now)) - frac(want);
  e -= Math.round(e);
  assert.ok(Math.abs(e * 500) < 2, `phase error ${e * 500} ms`);
});

test("the bar line moves only after Fosfora agrees for a while", () => {
  const tr = new BeatTracker({ barWindowMs: 6000 });
  for (const t of synth({ bpm: 120, seconds: 8 })) tr.push(t);
  const before = tr.fit().barAnchor;
  // Fosfora now says beat 1 is one beat later (bar fields shift, beats don't).
  const shifted = synth({ bpm: 120, seconds: 8, from: 8000 }).map((t) => {
    const idx = (Math.round(t.beatInBar * 4) + 3) % 4;
    return { ...t, beatInBar: idx / 4, barPhase: (idx + t.beatPhase) / 4 };
  });
  for (const t of shifted.slice(0, 20)) tr.push(t);
  assert.equal(tr.fit().barAnchor, before, "a brief disagreement is ignored");
  for (const t of shifted.slice(20)) tr.push(t);
  const after = tr.fit().barAnchor;
  assert.equal((((after - before) % 4) + 4) % 4, 1, "moved by one beat");
});

// ---------- the real feed ----------

test("on a real 60 s Fosfora feed the next phase is predicted to ~±30 ms", () => {
  const rows = readFileSync(
    new URL("./fixtures/fosfora-osc-60s.jsonl", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  const tr = new BeatTracker();
  const errs = [];
  for (const r of rows) {
    const fit = tr.fit();
    if (fit) {
      const pred = fitBeatAt(fit, r.t);
      let e = r.beat_phase - (pred - Math.floor(pred));
      e -= Math.round(e);
      errs.push((e * 60000) / fit.tempo);
      assert.ok(Math.abs(fit.tempo - r.bpm) < 1.5);
    }
    tr.push({
      at: r.t,
      beatPhase: r.beat_phase,
      barPhase: r.bar_phase,
      beatInBar: r.beat_in_bar,
      bpm: r.bpm,
      locked: r.beat_locked > 0.5,
    });
  }
  errs.sort((a, b) => a - b);
  const q = (p) => errs[Math.floor(p * (errs.length - 1))];
  assert.ok(errs.length > 1100);
  assert.ok(Math.abs(q(0.5)) < 6, `median ${q(0.5)}`);
  assert.ok(q(0.05) > -40 && q(0.95) < 40, `p5 ${q(0.05)} p95 ${q(0.95)}`);
});

// ---------- mappings ----------

test("normalizes sources and shapes a mapping", () => {
  assert.equal(normalizeSource("bass", 0.4), 0.4);
  assert.equal(normalizeSource("bass", 3), 1);
  assert.equal(normalizeSource("pan", 0), 0.5);
  assert.equal(normalizeSource("nope", 0.5), 0);
  const m = { ...newAudioMapping("a"), min: 1, max: 2, curve: 2 };
  assert.equal(mapValue(m, 0), 1);
  assert.equal(mapValue(m, 1), 2);
  assert.equal(mapValue(m, 0.5), 1.25);
  // Limits of the target are respected.
  assert.equal(mapValue({ ...m, max: 100 }, 1), 4);
});

test("pulses decay and smoothing has separate rise and fall", () => {
  assert.equal(pulse(0, 0.5), 1);
  assert.ok(Math.abs(pulse(0.5, 0.5) - Math.exp(-3)) < 1e-12);
  assert.equal(pulse(-0.1, 0.5), 0);
  assert.equal(smooth(0, 1, 16, 0, 200), 1, "no attack: jumps up");
  const down = smooth(1, 0, 16, 0, 200);
  assert.ok(down > 0.7 && down < 0.8, `release ${down}`);
});

test("combines several mappings per target and builds the CSS", () => {
  const v = combineTargets([
    { target: "zoom", amount: 1.1 },
    { target: "zoom", amount: 1.2 },
    { target: "hue", amount: 10 },
    { target: "hue", amount: 20 },
    { target: "blur", amount: 2 },
    { target: "blur", amount: 5 },
  ]);
  assert.ok(Math.abs(v.zoom - 1.32) < 1e-12);
  assert.equal(v.hue, 30);
  assert.equal(v.blur, 5);
  const css = targetsToStyle(v);
  assert.match(css.transform, /scale\(1\.32/);
  assert.match(css.filter, /hue-rotate\(30deg\)/);
  assert.equal(css.opacity, "1");
});

test("saved mappings are sanitized", () => {
  const out = sanitizeMappings([
    { id: "x", source: "bass", target: "zoom", min: 1, max: 1.5 },
    { id: "y", source: "bogus", target: "zoom" },
    null,
    { id: "z", source: "kick", target: "blur", releaseMs: -5, curve: 0 },
  ]);
  assert.deepEqual(
    out.map((m) => m.id),
    ["x", "z"],
  );
  assert.equal(out[1].releaseMs, 0);
  assert.equal(out[1].curve, 1);
  assert.deepEqual(sanitizeMappings("nope"), []);
});

// ---------- triggers ----------

import { TriggerDetector } from "../src/common/fosforaTriggers.ts";

test("a level trigger fires on the rise, re-arms after falling, respects the gap", () => {
  const d = new TriggerDetector("kick", 0.5, 100);
  const feed = (at, kick) => d.push(at, { kick });
  assert.equal(feed(0, 0.2), false);
  assert.equal(feed(30, 0.6), true, "rises through the threshold");
  assert.equal(feed(60, 0.9), false, "still high: no repeat");
  assert.equal(feed(90, 0.4), false, "not below the re-arm level yet");
  assert.equal(feed(120, 0.3), false, "re-armed");
  assert.equal(feed(150, 0.7), true, "fires again");
  assert.equal(feed(180, 0.1), false);
  assert.equal(feed(200, 0.8), false, "inside the 100 ms gap");
});

test("a count trigger fires when Fosfora's count goes up", () => {
  const d = new TriggerDetector("drop", 0.5, 0);
  assert.equal(d.push(0, { drop_count: 9 }), false, "baseline");
  assert.equal(d.push(30, { drop_count: 9 }), false);
  assert.equal(d.push(60, { drop_count: 10 }), true);
  assert.equal(d.push(90, { drop_count: 10 }), false);
  assert.equal(d.push(120, { drop_count: 2 }), false, "Fosfora restarted");
  assert.equal(d.push(150, { drop_count: 3 }), true);
  assert.equal(d.push(180, {}), false, "value missing");
  assert.equal(new TriggerDetector("nope", 0.5, 0).push(0, { kick: 1 }), false);
});

test("on the real feed: beat and downbeat counts fire at Fosfora's rate", () => {
  const rows = readFileSync(
    new URL("./fixtures/fosfora-osc-60s.jsonl", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  const beat = new TriggerDetector("beat", 0.5, 0);
  const bar = new TriggerDetector("downbeat", 0.5, 0);
  let beats = 0;
  let bars = 0;
  for (const r of rows) {
    if (beat.push(r.t, r)) beats++;
    if (bar.push(r.t, r)) bars++;
  }
  const secs = (rows[rows.length - 1].t - rows[0].t) / 1000;
  // ~197 BPM: about 3.3 beats/s; bars a quarter or third of that.
  assert.ok(
    beats / secs > 2.5 && beats / secs < 3.6,
    `${beats / secs} beats/s`,
  );
  assert.ok(
    bars > beats / 5 && bars < beats / 2.5,
    `${bars} bars for ${beats} beats`,
  );
});
