<h1 align="center">
  <img alt="flipflip" src="./docs/doc_images/flipflip_logo.png" height="32" />
  <span>FlipFlip</span>
</h1>
<p align="center">
  <a href="https://github.com/regtemp8/flipflip/blob/v5.0.0/LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-brightgreen.svg" alt="License"/>
  </a>
  <a href="https://github.com/regtemp8/flipflip/releases">
    <img src="https://img.shields.io/github/v/release/regtemp8/flipflip?logo=github" alt="GitHub release (latest by date)"/>
  </a>
  <a href="https://github.com/regtemp8/flipflip/blob/v5.0.0/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="Contributing"/>
  </a>
  <a href="https://regtemp8.github.io/flipflip/">
    <img src="https://img.shields.io/badge/docs-user_manual-blue.svg" alt="Docs"/>
  </a>
  <a href="https://github.com/regtemp8/flipflip/blob/v5.0.0/SUPPORT.md">
    <img src="https://img.shields.io/badge/support-SUPPORT.md-blue.svg" alt="Support"/>
  </a>
  <span>
    <img src="https://img.shields.io/github/downloads/regtemp8/flipflip/total" alt="Downloads"/>
  </span>
  <a href="https://discord.gg/xU88npVvF">
    <img src="https://img.shields.io/discord/1414566995474780164.svg?logo=discord" alt="Discord"/>
  </a>
  <a href="https://reddit.com/r/flipflip">
    <img src="https://img.shields.io/badge/follow-/r/flipflip-orange.svg?logo=reddit" alt="Reddit"/>
  </a>
</p>
<h3 align="center">
  A customizable slideshow player for images and videos with <i>lots</i> of bells and whistles.
</h3>

![Screenshot](./docs/doc_images/flipflip_home.png)

## Features

- **[Media sources](https://regtemp8.github.io/flipflip/#/v5/sources)** - Use local files or pull from Tumblr, Imgur, DeviantArt, Booru, and more.
- **[Playback features](https://regtemp8.github.io/flipflip/#/v5/playing_scene)** - Control video and audio playback with a dedicated sidebar and context menu actions.
- **[Visual effects](https://regtemp8.github.io/flipflip/#/v5/effects)** - Apply zoom, transitions, cross‑fade, slide, strobe/pulse, fade in/out, panning, and overlay effects.
- **[Grids](https://regtemp8.github.io/flipflip/#/v5/grid)** - Play multiple scenes in a grid with clone and mirror cell options.
- **[Audio](https://regtemp8.github.io/flipflip/#/v5/audio_library)** - Build playlists and organize tracks with the Audio Library.
- **[Organization](https://regtemp8.github.io/flipflip/#/v5/library)** - Library and tagging system to organize sources and generate slideshows.
- **[Captions](https://regtemp8.github.io/flipflip/#/v5/scriptor)** - Caption scripting support for dynamic text overlays.
- **[Ableton Link](#ableton-link)** - Follow the tempo and beat of DJ software, Ableton Live and other Link apps on your network.

## Getting Started

New to FlipFlip? The [quick start guide](https://regtemp8.github.io/flipflip/#/v5/quickstart) walks you through creating your first scene, adding sources, and starting playback.

## Ableton Link

FlipFlip can join an [Ableton Link](https://www.ableton.com/link/) session on the local network. Turn it on in **Settings → General → Ableton Link**.

While Link is on:

- Every **BPM** timing option (slides, strobe, fade in/out, cross-fade, slide, pan, zoom/move, captions and the audio tick) uses the session tempo instead of the audio track's BPM, so scenes work without audio.
- Repeating changes (the next image, back and forth, strobe and fade pulses) land on the session's beat grid instead of drifting. Grid points are laid out from the bar's downbeat, so they line up with the other Link apps. The **BPM Multiplier** goes in musical steps from 1/64x to 16x: 1x is one change per beat, 1/4x one per bar in 4/4, 1/64x one per 16 bars, 16x sixteen per beat. Settings saved by older versions (0.1x-10x) are converted to the nearest step.
- **Beats per bar** must match the other apps' quantum (4 in most software).
- **Lead** fires changes early to make up for delay further down the video chain, such as a capture card or video mixer. Measure that delay, then enter it here.

FlipFlip only follows the session tempo; it never sets it. With Link off, BPM timing works exactly as before.

Developers: `node native/link/tools/peer.js [bpm]` runs a bare Link peer for testing, and `yarn test` runs the beat-grid tests. Setting `FLIPFLIP_DATA_DIR` makes a development build keep its library, settings and caches in that folder, away from an installed FlipFlip.

### Building

Link support is a small native addon in `native/link`, built with node-gyp during `yarn install`. Clone with submodules (`git clone --recursive`, or `git submodule update --init --recursive` afterwards), and install a C++ toolchain: Visual Studio Build Tools on Windows, Xcode Command Line Tools on macOS, `build-essential` on Linux. If the addon is missing, FlipFlip still runs; the Link setting then shows that Link is unavailable.

### License note

[Ableton Link](https://github.com/Ableton/link) is licensed under GPL-2.0-or-later, so `native/link` is too. FlipFlip's own code stays MIT, but builds that include the addon are distributed under the GPL as a whole. See [native/link/LICENSE.md](native/link/LICENSE.md).
