#!/usr/bin/env node
// A bare Ableton Link peer for testing FlipFlip without other Link software.
//
//   node native/link/tools/peer.js [bpm] [seconds] [quantum]
//
// Joins the Link session, proposes [bpm] if given, then prints one line per
// beat: peers, tempo, beat and phase. With [seconds] it exits after that long.
// Flags: --json prints one JSON object per line (for scripts).
"use strict";

const link = require("..");

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const json = process.argv.includes("--json");
const bpm = args[0] ? Number(args[0]) : undefined;
const seconds = args[1] ? Number(args[1]) : undefined;
const quantum = args[2] ? Number(args[2]) : 4;

link.enable(true);
if (bpm) {
  // Give discovery a moment so the proposal reaches an existing session.
  setTimeout(() => link.setTempo(bpm), 1500);
}

let lastBeat = -1;
const timer = setInterval(() => {
  const s = link.state(quantum);
  const beat = Math.floor(s.beat);
  if (beat !== lastBeat) {
    lastBeat = beat;
    const t = performance.timeOrigin + performance.now();
    if (json) {
      console.log(JSON.stringify({ t, ...s }));
    } else {
      console.log(
        `peers=${s.peers} tempo=${s.tempo.toFixed(2)} beat=${s.beat.toFixed(3)} phase=${s.phase.toFixed(3)}`,
      );
    }
  }
}, 5);

if (seconds) {
  setTimeout(() => {
    clearInterval(timer);
    link.enable(false);
    process.exit(0);
  }, seconds * 1000);
}
