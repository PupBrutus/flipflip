// Minimal OSC 1.0 decoder for the Fosfora interlink. No imports, so the tests
// in test/ can load this file directly with Node's TypeScript type stripping.
//
// Only what Fosfora sends is decoded: messages with float32 (f), int32 (i),
// string (s) and the argument-free T/F/N/I tags. Bundles are unpacked, and
// their time tag is kept so a sender that adds one can be timed exactly.
// Anything malformed is dropped rather than thrown.

export type OscArg = number | string | boolean | null;

export interface OscMessage {
  address: string;
  args: OscArg[];
  /**
   * The enclosing bundle's time tag as epoch milliseconds, if the message
   * came in a bundle with a real time (not "immediately").
   */
  timeTag?: number;
}

// Seconds between the NTP epoch (1900) and the Unix epoch (1970).
const NTP_UNIX_OFFSET = 2208988800;

function readString(
  view: DataView,
  offset: number,
): { value: string; next: number } | null {
  let end = offset;
  while (end < view.byteLength && view.getUint8(end) !== 0) {
    end++;
  }
  if (end >= view.byteLength) {
    return null;
  }
  let value = "";
  for (let i = offset; i < end; i++) {
    value += String.fromCharCode(view.getUint8(i));
  }
  // The string, its terminating zero, then padding to a multiple of 4.
  return { value, next: (end + 4) & ~3 };
}

function decodeMessage(view: DataView, timeTag?: number): OscMessage | null {
  const address = readString(view, 0);
  if (!address || !address.value.startsWith("/")) {
    return null;
  }
  const tags = readString(view, address.next);
  if (!tags || !tags.value.startsWith(",")) {
    return null;
  }
  const args: OscArg[] = [];
  let offset = tags.next;
  for (const tag of tags.value.slice(1)) {
    switch (tag) {
      case "f":
        if (offset + 4 > view.byteLength) return null;
        args.push(view.getFloat32(offset, false));
        offset += 4;
        break;
      case "i":
        if (offset + 4 > view.byteLength) return null;
        args.push(view.getInt32(offset, false));
        offset += 4;
        break;
      case "s": {
        const s = readString(view, offset);
        if (!s) return null;
        args.push(s.value);
        offset = s.next;
        break;
      }
      case "T":
        args.push(true);
        break;
      case "F":
        args.push(false);
        break;
      case "N":
      case "I":
        args.push(null);
        break;
      default:
        // An argument type we can't size: the rest can't be read.
        return null;
    }
  }
  const message: OscMessage = { address: address.value, args };
  if (timeTag != null) {
    message.timeTag = timeTag;
  }
  return message;
}

function decodeTimeTag(view: DataView, offset: number): number | undefined {
  const seconds = view.getUint32(offset, false);
  const fraction = view.getUint32(offset + 4, false);
  if (seconds === 0 && fraction <= 1) {
    return undefined; // "immediately"
  }
  return (seconds - NTP_UNIX_OFFSET) * 1000 + (fraction / 2 ** 32) * 1000;
}

function decodeInto(view: DataView, out: OscMessage[], depth: number) {
  if (view.byteLength < 8 || depth > 8) {
    return;
  }
  // "#bundle\0"
  if (view.getUint8(0) === 0x23) {
    const head = readString(view, 0);
    if (!head || head.value !== "#bundle" || view.byteLength < 16) {
      return;
    }
    const timeTag = decodeTimeTag(view, 8);
    let offset = 16;
    while (offset + 4 <= view.byteLength) {
      const size = view.getInt32(offset, false);
      offset += 4;
      if (size <= 0 || offset + size > view.byteLength) {
        return;
      }
      const inner = new DataView(view.buffer, view.byteOffset + offset, size);
      const before = out.length;
      decodeInto(inner, out, depth + 1);
      for (let i = before; i < out.length; i++) {
        if (out[i].timeTag == null && timeTag != null) {
          out[i].timeTag = timeTag;
        }
      }
      offset += size;
    }
    return;
  }
  const message = decodeMessage(view);
  if (message) {
    out.push(message);
  }
}

/** Decode one UDP datagram into its OSC messages (none if malformed). */
export function decodeOsc(data: Uint8Array): OscMessage[] {
  const out: OscMessage[] = [];
  decodeInto(
    new DataView(data.buffer, data.byteOffset, data.byteLength),
    out,
    0,
  );
  return out;
}

/** Encode a message of float/int/string args (used by tests and the fake sender). */
export function encodeOsc(
  address: string,
  args: Array<number | string>,
  types?: string,
): Uint8Array {
  const parts: number[] = [];
  const pushString = (s: string) => {
    for (let i = 0; i < s.length; i++) parts.push(s.charCodeAt(i) & 0xff);
    parts.push(0);
    while (parts.length % 4 !== 0) parts.push(0);
  };
  const tagString =
    types ?? args.map((a) => (typeof a === "string" ? "s" : "f")).join("");
  pushString(address);
  pushString("," + tagString);
  const scratch = new DataView(new ArrayBuffer(4));
  args.forEach((a, i) => {
    const t = tagString[i];
    if (t === "s") {
      pushString(String(a));
      return;
    }
    if (t === "i") {
      scratch.setInt32(0, Number(a), false);
    } else {
      scratch.setFloat32(0, Number(a), false);
    }
    for (let b = 0; b < 4; b++) parts.push(scratch.getUint8(b));
  });
  return Uint8Array.from(parts);
}
