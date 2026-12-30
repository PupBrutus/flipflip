// Hydrus sources without an upfront metadata pass, and stills rendered by
// Hydrus at screen size. No imports, so test/ can load this file directly.
//
// Hydrus's /get_files/render takes still images (any format it can draw:
// JXL, AVIF, HEIF, PSD...) and ugoira; it scales to exactly the width and
// height given, so keeping the aspect ratio needs the file's own size, which
// the main process looks up per file when it is about to be shown.

/** How a group of files is played. */
export type HydrusKind = "still" | "animation" | "ugoira" | "video";

export interface HydrusGroup {
  /** Added to the source's search to find this group's files. */
  predicate: string;
  kind: HydrusKind;
  /** Put at the end of the file's URL: FlipFlip picks <img>/<video> by it. */
  ext: string;
}

/**
 * The file types FlipFlip plays, as Hydrus system predicates. Formats a
 * browser can't show (animated JXL/AVIF/HEIF, AVI, WMV, FLV...) are left out,
 * as FlipFlip's extension lists left them out before.
 */
export const HYDRUS_GROUPS: HydrusGroup[] = [
  // Every still image Hydrus can render (static GIF, JXL and AVIF included).
  { predicate: "system:filetype = image", kind: "still", ext: ".jpg" },
  {
    predicate: "system:filetype = animated gif",
    kind: "animation",
    ext: ".gif",
  },
  { predicate: "system:filetype = apng", kind: "animation", ext: ".png" },
  {
    predicate: "system:filetype = animated webp",
    kind: "animation",
    ext: ".webp",
  },
  // A zip of frames: Hydrus renders it as an APNG.
  { predicate: "system:filetype = ugoira", kind: "ugoira", ext: ".png" },
  { predicate: "system:filetype = mp4", kind: "video", ext: ".mp4" },
  { predicate: "system:filetype = webm", kind: "video", ext: ".webm" },
  { predicate: "system:filetype = matroska", kind: "video", ext: ".mkv" },
  { predicate: "system:filetype = quicktime", kind: "video", ext: ".mov" },
];

/** Query parameter marking a still to be fitted to the screen by the main process. */
export const HYDRUS_FIT_PARAM = "ff_fit";
export const HYDRUS_KEY_PARAM = "Hydrus-Client-API-Access-Key";
/** JPEG quality of rendered stills. */
export const HYDRUS_RENDER_QUALITY = 90;

/**
 * The groups a scene's image filter (FlipFlip's IF values) needs.
 * "if.images" is stills and animations, "if.stills" stills only,
 * "if.gifs" animations only, "if.videos" videos only, anything else all.
 */
export function hydrusGroupsForFilter(filter: string): HydrusGroup[] {
  const kinds: HydrusKind[] =
    filter == "if.stills"
      ? ["still"]
      : filter == "if.images"
        ? ["still", "animation", "ugoira"]
        : filter == "if.gifs"
          ? ["animation", "ugoira"]
          : filter == "if.videos"
            ? ["video"]
            : ["still", "animation", "ugoira", "video"];
  return HYDRUS_GROUPS.filter((g) => kinds.includes(g.kind));
}

/**
 * The search that finds a group's files among the source's: the source's
 * search with the group's predicate ANDed to it. A `system:limit` is dropped,
 * so the group search covers every file the source's own (limited, perhaps
 * randomly ordered) search can return; its results only classify those files.
 */
export function hydrusGroupSearchURL(searchURL: string, predicate: string) {
  const url = new URL(searchURL);
  let tags: unknown = [];
  const raw = url.searchParams.get("tags");
  if (raw) {
    tags = JSON.parse(raw);
  }
  if (!Array.isArray(tags)) {
    throw new Error("The Hydrus search has no tag list");
  }
  const kept = tags.filter(
    (t) => !(typeof t == "string" && /^system:\s*limit\b/i.test(t.trim())),
  );
  url.searchParams.set("tags", JSON.stringify([...kept, predicate]));
  return url.toString();
}

/** The URL FlipFlip plays for a file of a group. */
export function hydrusFileURL(
  hydrusURL: string,
  apiKey: string,
  fileID: number,
  group: HydrusGroup,
) {
  const key = `${HYDRUS_KEY_PARAM}=${encodeURIComponent(apiKey)}`;
  switch (group.kind) {
    case "still":
      return (
        `${hydrusURL}/get_files/render?file_id=${fileID}&render_format=1` +
        `&render_quality=${HYDRUS_RENDER_QUALITY}&${key}&${HYDRUS_FIT_PARAM}=1&ext=${group.ext}`
      );
    case "ugoira":
      return `${hydrusURL}/get_files/render?file_id=${fileID}&render_format=23&${key}&ext=${group.ext}`;
    default:
      return `${hydrusURL}/get_files/file?file_id=${fileID}&${key}&ext=${group.ext}`;
  }
}

/** A still FlipFlip asked to have fitted to the screen. */
export function isHydrusFitURL(url: string) {
  return (
    url.includes("/get_files/render?") && url.includes(`${HYDRUS_FIT_PARAM}=1`)
  );
}

/**
 * The size to render a `width` x `height` image at so it covers a
 * `screenWidth` x `screenHeight` screen (enough for both fit and fill), never
 * larger than the image itself. null: render at the image's own size.
 */
export function hydrusRenderSize(
  width: number,
  height: number,
  screenWidth: number,
  screenHeight: number,
): { width: number; height: number } | null {
  if (!(width > 0 && height > 0 && screenWidth > 0 && screenHeight > 0)) {
    return null;
  }
  const scale = Math.max(screenWidth / width, screenHeight / height);
  if (scale >= 1) {
    return null;
  }
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Files in the order the source's own search gave them, each with the first
 * group whose search found it; files in no group (PDFs, audio...) are left out.
 */
export function classifyHydrusFiles(
  orderedIDs: number[],
  groupIDs: { group: HydrusGroup; ids: number[] }[],
): { id: number; group: HydrusGroup }[] {
  const groupOf = new Map<number, HydrusGroup>();
  for (const { group, ids } of groupIDs) {
    for (const id of ids) {
      if (!groupOf.has(id)) {
        groupOf.set(id, group);
      }
    }
  }
  const out: { id: number; group: HydrusGroup }[] = [];
  for (const id of orderedIDs) {
    const group = groupOf.get(id);
    if (group) {
      out.push({ id, group });
    }
  }
  return out;
}
