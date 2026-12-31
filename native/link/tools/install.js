#!/usr/bin/env node
// Install script for the Link addon. The addon is optional: FlipFlip runs
// without it and reports Link as unavailable. As a workspace its build
// failure would fail the whole `yarn install`, so on a normal machine a
// failed build only warns. In CI (CI is set) it still fails, so a release is
// never built without Link by accident.
"use strict";

const { spawnSync } = require("node:child_process");

const result = spawnSync("node-gyp rebuild", {
  cwd: __dirname + "/..",
  stdio: "inherit",
  shell: true,
});
if (result.status === 0) {
  process.exit(0);
}
if (process.env.CI) {
  console.error("flipflip-link-native: build failed (CI): failing install");
  process.exit(result.status || 1);
}
console.warn(
  "flipflip-link-native: build failed; FlipFlip will run without Ableton Link",
);
process.exit(0);
