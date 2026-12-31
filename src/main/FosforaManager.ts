import dgram from "dgram";
import { BrowserWindow } from "electron";

import { IPC } from "../common/const";
import { decodeOsc } from "../common/osc";
import {
  FosforaFrame,
  FosforaOptions,
  FosforaStatus,
} from "../common/FosforaState";

// Fosfora's OSC output, received over UDP. Off unless the user turns it on in
// Settings. Fosfora sends each analysis tick as ~70 separate messages (no
// bundles), back to back; they are gathered into one frame per tick and sent
// to every window.

const DEFAULT_PORT = 9101;
// The first message of each of Fosfora's ticks; a new one starts a frame.
const FRAME_START = "audio/bands/sub_bass";
// The last message of a tick; also ends a frame.
const FRAME_END = "state/timeline/transition_progress";
// If a tick's last message never comes, send what arrived after this long.
const FRAME_QUIET_MS = 4;
const STATUS_MS = 500;
const RATE_WINDOW_MS = 2000;

let options: FosforaOptions = {
  enabled: false,
  port: DEFAULT_PORT,
  allowFrom: "",
};
let socket: dgram.Socket | undefined;
let listening = false;
let error: string | undefined;
let lastFrom: string | undefined;
let ignored = 0;
let frame: FosforaFrame | undefined;
let quietTimer: ReturnType<typeof setTimeout> | undefined;
let statusTimer: ReturnType<typeof setInterval> | undefined;
const frameTimes: number[] = [];

function now(): number {
  return performance.timeOrigin + performance.now();
}

function sendAll(channel: string, payload: unknown) {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) {
      window.webContents.send(channel, payload);
    }
  }
}

export function getFosforaStatus(): FosforaStatus {
  const t = now();
  while (frameTimes.length && frameTimes[0] < t - RATE_WINDOW_MS) {
    frameTimes.shift();
  }
  return {
    enabled: options.enabled,
    listening,
    port: options.port,
    error,
    from: lastFrom,
    rate: frameTimes.length / (RATE_WINDOW_MS / 1000),
    lastAt: frameTimes.length ? frameTimes[frameTimes.length - 1] : 0,
    ignored,
  };
}

function flush() {
  if (quietTimer) {
    clearTimeout(quietTimer);
    quietTimer = undefined;
  }
  if (!frame) {
    return;
  }
  const done = frame;
  frame = undefined;
  if (Object.keys(done.audio).length === 0) {
    return;
  }
  frameTimes.push(now());
  sendAll(IPC.fosforaFrame, done);
}

/** Strip Fosfora's namespace: "/fosfora/audio/rms" -> "audio/rms". */
function localAddress(address: string): string | undefined {
  const m = /^\/(fosfora|phosphor)\/(.+)$/.exec(address);
  return m ? m[2] : undefined;
}

function onMessage(data: Buffer, rinfo: dgram.RemoteInfo) {
  if (options.allowFrom && rinfo.address !== options.allowFrom) {
    ignored++;
    return;
  }
  const arrived = now();
  lastFrom = rinfo.address;
  for (const msg of decodeOsc(new Uint8Array(data))) {
    const addr = localAddress(msg.address);
    if (!addr) {
      continue;
    }
    if (addr === FRAME_START || !frame) {
      flush();
      frame = { at: msg.timeTag ?? arrived, audio: {} };
    }
    const value = msg.args[0];
    if (addr.startsWith("audio/") && typeof value === "number") {
      frame.audio[addr.slice(6)] = value;
    } else if (addr === "state/effect" && typeof value === "string") {
      frame.effect = value;
    }
    if (addr === FRAME_END) {
      flush();
    }
  }
  if (frame) {
    if (quietTimer) {
      clearTimeout(quietTimer);
    }
    quietTimer = setTimeout(flush, FRAME_QUIET_MS);
  }
}

function close() {
  flush();
  if (socket) {
    socket.removeAllListeners();
    try {
      socket.close();
    } catch {
      // already closed
    }
    socket = undefined;
  }
  listening = false;
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = undefined;
  }
}

function open() {
  const s = dgram.createSocket({ type: "udp4", reuseAddr: false });
  socket = s;
  error = undefined;
  s.on("message", onMessage);
  s.on("error", (e) => {
    error = e.message;
    close();
    sendAll(IPC.fosforaStatus, getFosforaStatus());
  });
  s.on("listening", () => {
    listening = true;
    sendAll(IPC.fosforaStatus, getFosforaStatus());
  });
  s.bind(options.port);
  statusTimer = setInterval(
    () => sendAll(IPC.fosforaStatus, getFosforaStatus()),
    STATUS_MS,
  );
}

function clampPort(p: number): number {
  return Number.isInteger(p) && p >= 1024 && p <= 65535 ? p : DEFAULT_PORT;
}

/** Start or stop listening; called whenever the settings change. */
export function configureFosfora(next: FosforaOptions) {
  const wanted: FosforaOptions = {
    enabled: !!next?.enabled,
    port: clampPort(Number(next?.port)),
    allowFrom: typeof next?.allowFrom === "string" ? next.allowFrom.trim() : "",
  };
  const reopen =
    wanted.enabled !== options.enabled || wanted.port !== options.port;
  options = wanted;
  if (reopen || (!socket && options.enabled)) {
    close();
    error = undefined;
    ignored = 0;
    frameTimes.length = 0;
    if (options.enabled) {
      open();
    }
  }
  sendAll(IPC.fosforaStatus, getFosforaStatus());
}

export function releaseFosfora() {
  options = { ...options, enabled: false };
  close();
}
