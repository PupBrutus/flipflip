import { net, screen } from "electron";

import {
  HYDRUS_FIT_PARAM,
  HYDRUS_KEY_PARAM,
  hydrusRenderSize,
} from "../common/hydrusRender";

// Hydrus stills are listed without their size (see loadHydrus), and Hydrus
// scales a render to exactly the size asked for. So each still's width and
// height are looked up when it's about to be shown: requests that arrive
// close together are sent as one basic-metadata call.
const BATCH_DELAY_MS = 15;
const BATCH_MAX = 64;
const SIZE_CACHE_MAX = 50000;
const TIMEOUT_MS = 15000;

type Size = { width: number; height: number } | null;

interface Pending {
  ids: Map<number, ((size: Size) => void)[]>;
  timer?: ReturnType<typeof setTimeout>;
}

// Per Hydrus client (origin + access key).
const pending = new Map<string, Pending>();
const sizes = new Map<string, Size>();

function remember(key: string, size: Size) {
  if (sizes.size >= SIZE_CACHE_MAX) {
    sizes.delete(sizes.keys().next().value as string);
  }
  sizes.set(key, size);
}

async function flush(origin: string, apiKey: string) {
  const batchKey = origin + "|" + apiKey;
  const batch = pending.get(batchKey);
  if (!batch) return;
  pending.delete(batchKey);
  const ids = [...batch.ids.keys()];
  const found = new Map<number, Size>();
  try {
    const url =
      `${origin}/get_files/file_metadata?only_return_basic_information=true` +
      `&include_services_object=false&file_ids=${encodeURIComponent(JSON.stringify(ids))}`;
    const res = await net.fetch(url, {
      headers: { [HYDRUS_KEY_PARAM]: apiKey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) {
      const json = await res.json();
      for (const m of json.metadata ?? []) {
        if (Number.isInteger(m.file_id)) {
          found.set(
            m.file_id,
            m.width > 0 && m.height > 0
              ? { width: m.width, height: m.height }
              : null,
          );
        }
      }
    } else {
      console.warn("Hydrus metadata request failed:", res.status);
    }
  } catch (e) {
    console.warn("Hydrus metadata request failed:", e);
  }
  for (const [id, waiting] of batch.ids) {
    const size = found.get(id) ?? null;
    // Only cache answers: a failed request is tried again next time.
    if (found.has(id)) remember(`${batchKey}|${id}`, size);
    for (const done of waiting) done(size);
  }
}

/** A file's width and height (null if unknown), batched with other lookups. */
function fileSize(origin: string, apiKey: string, id: number): Promise<Size> {
  const batchKey = origin + "|" + apiKey;
  const cached = sizes.get(`${batchKey}|${id}`);
  if (cached !== undefined) return Promise.resolve(cached);
  return new Promise((resolve) => {
    let batch = pending.get(batchKey);
    if (!batch) {
      batch = { ids: new Map() };
      pending.set(batchKey, batch);
    }
    const waiting = batch.ids.get(id) ?? [];
    waiting.push(resolve);
    batch.ids.set(id, waiting);
    if (batch.ids.size >= BATCH_MAX) {
      clearTimeout(batch.timer);
      void flush(origin, apiKey);
    } else if (!batch.timer) {
      batch.timer = setTimeout(
        () => void flush(origin, apiKey),
        BATCH_DELAY_MS,
      );
    }
  });
}

/** The largest screen, in device pixels: no window is bigger than this. */
function screenSize() {
  let width = 0;
  let height = 0;
  for (const d of screen.getAllDisplays()) {
    width = Math.max(width, Math.round(d.size.width * d.scaleFactor));
    height = Math.max(height, Math.round(d.size.height * d.scaleFactor));
  }
  return { width, height };
}

/**
 * Fetches a still marked for fitting (see hydrusFileURL): Hydrus renders it as
 * a JPEG just large enough to cover the largest screen. If its size can't be
 * found, it's rendered at its own size.
 */
export async function fetchHydrusFit(rawURL: string, init?: RequestInit) {
  const url = new URL(rawURL);
  url.searchParams.delete(HYDRUS_FIT_PARAM);
  const apiKey = url.searchParams.get(HYDRUS_KEY_PARAM) ?? "";
  const id = Number(url.searchParams.get("file_id"));
  if (Number.isInteger(id)) {
    const size = await fileSize(url.origin, apiKey, id);
    const screen = screenSize();
    const target = size
      ? hydrusRenderSize(size.width, size.height, screen.width, screen.height)
      : null;
    if (target) {
      url.searchParams.set("width", String(target.width));
      url.searchParams.set("height", String(target.height));
    }
  }
  // The key goes in a header rather than the URL Hydrus logs.
  url.searchParams.delete(HYDRUS_KEY_PARAM);
  return net.fetch(url.toString(), {
    ...init,
    headers: { [HYDRUS_KEY_PARAM]: apiKey },
  });
}
