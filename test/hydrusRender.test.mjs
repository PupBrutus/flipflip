import { test } from "node:test";
import assert from "node:assert/strict";

import {
  HYDRUS_GROUPS,
  classifyHydrusFiles,
  hydrusFileURL,
  hydrusGroupSearchURL,
  hydrusGroupsForFilter,
  hydrusRenderSize,
  isHydrusFitURL,
} from "../src/common/hydrusRender.ts";

const base = "http://127.0.0.1:45869";
const search = (tags) =>
  `${base}/get_files/search_files?tags=${encodeURIComponent(JSON.stringify(tags))}&file_sort_type=4&file_sort_asc=true`;
const tagsOf = (url) => JSON.parse(new URL(url).searchParams.get("tags"));
const kinds = (groups) => [...new Set(groups.map((g) => g.kind))];

test("filters pick their groups", () => {
  assert.deepEqual(kinds(hydrusGroupsForFilter("if.any")), ["still", "animation", "ugoira", "video"]);
  assert.deepEqual(kinds(hydrusGroupsForFilter("if.stills")), ["still"]);
  assert.deepEqual(kinds(hydrusGroupsForFilter("if.images")), ["still", "animation", "ugoira"]);
  assert.deepEqual(kinds(hydrusGroupsForFilter("if.gifs")), ["animation", "ugoira"]);
  assert.deepEqual(kinds(hydrusGroupsForFilter("if.videos")), ["video"]);
});

test("group searches AND the predicate and drop system:limit", () => {
  const url = hydrusGroupSearchURL(
    search(["blue sky", ["cat", "dog"], "system:limit = 50", "system:width > 1000"]),
    "system:filetype = image",
  );
  assert.deepEqual(tagsOf(url), ["blue sky", ["cat", "dog"], "system:width > 1000", "system:filetype = image"]);
  // Other parameters are kept.
  assert.equal(new URL(url).searchParams.get("file_sort_type"), "4");
  assert.equal(new URL(url).pathname, "/get_files/search_files");
});

test("a search without tags gets just the predicate", () => {
  const url = hydrusGroupSearchURL(`${base}/get_files/search_files`, "system:filetype = mp4");
  assert.deepEqual(tagsOf(url), ["system:filetype = mp4"]);
});

test("file URLs end with the extension FlipFlip picks the element by", () => {
  const still = HYDRUS_GROUPS.find((g) => g.kind == "still");
  const gif = HYDRUS_GROUPS.find((g) => g.ext == ".gif");
  const ugoira = HYDRUS_GROUPS.find((g) => g.kind == "ugoira");
  const webm = HYDRUS_GROUPS.find((g) => g.ext == ".webm");

  const s = hydrusFileURL(base, "k&y", 7, still);
  assert.match(s, /\/get_files\/render\?file_id=7&render_format=1&/);
  assert.ok(s.endsWith("&ext=.jpg"));
  assert.ok(s.includes("Hydrus-Client-API-Access-Key=k%26y"));
  assert.ok(isHydrusFitURL(s));

  const g = hydrusFileURL(base, "k", 8, gif);
  assert.equal(g, `${base}/get_files/file?file_id=8&Hydrus-Client-API-Access-Key=k&ext=.gif`);
  assert.ok(!isHydrusFitURL(g));

  const u = hydrusFileURL(base, "k", 9, ugoira);
  assert.match(u, /render_format=23/);
  assert.ok(!isHydrusFitURL(u), "ugoira renders at its own size");

  assert.ok(hydrusFileURL(base, "k", 10, webm).endsWith("&ext=.webm"));
});

test("render size covers the screen, keeps the shape, never upscales", () => {
  // A 4000x3000 photo on a 1280x720 screen: width-limited cover is 1280x960.
  assert.deepEqual(hydrusRenderSize(4000, 3000, 1280, 720), { width: 1280, height: 960 });
  // A tall 2000x6000 image: covering 1280 wide needs 1280x3840.
  assert.deepEqual(hydrusRenderSize(2000, 6000, 1280, 720), { width: 1280, height: 3840 });
  // Already smaller than the screen in one direction: its own size.
  assert.equal(hydrusRenderSize(1000, 3000, 1280, 720), null);
  assert.equal(hydrusRenderSize(800, 600, 1920, 1080), null);
  // Unknown sizes: its own size.
  assert.equal(hydrusRenderSize(0, 0, 1280, 720), null);
  assert.equal(hydrusRenderSize(4000, 3000, 0, 0), null);
});

test("files keep the source's order; unplayable ones are dropped", () => {
  const [still, gif, mp4] = [
    HYDRUS_GROUPS.find((g) => g.kind == "still"),
    HYDRUS_GROUPS.find((g) => g.ext == ".gif"),
    HYDRUS_GROUPS.find((g) => g.ext == ".mp4"),
  ];
  const out = classifyHydrusFiles(
    [5, 3, 9, 1, 7],
    [
      { group: still, ids: [1, 5] },
      { group: gif, ids: [9] },
      { group: mp4, ids: [3, 5] }, // 5 is already a still: the first group wins
    ],
  );
  assert.deepEqual(
    out.map(({ id, group }) => [id, group.ext]),
    [[5, ".jpg"], [3, ".mp4"], [9, ".gif"], [1, ".jpg"]], // 7: a PDF, say
  );
});
