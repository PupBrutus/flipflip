import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildHydrusTags,
  cleanHydrusChip,
  describeHydrusTags,
} from "../src/common/hydrusSearch.ts";

test("plain chips are ANDed as before", () => {
  assert.deepEqual(
    buildHydrusTags(["outdoors", "-blurry", "system:width > 1000"]),
    ["outdoors", "-blurry", "system:width > 1000"],
  );
});

test("brackets and quotes come off; negation stays in front", () => {
  assert.equal(cleanHydrusChip("[blue eyes]"), "blue eyes");
  assert.equal(cleanHydrusChip('"blue eyes"'), "blue eyes");
  assert.equal(
    cleanHydrusChip("'character:samus aran'"),
    "character:samus aran",
  );
  assert.equal(cleanHydrusChip('-"blue eyes"'), "-blue eyes");
  assert.equal(cleanHydrusChip("-[blurry]"), "-blurry");
  assert.equal(cleanHydrusChip("   "), "");
});

test("an OR chip joins its neighbours into one group", () => {
  assert.deepEqual(
    buildHydrusTags([
      "outdoors",
      "blue",
      "OR",
      "green",
      "OR",
      "character:samus",
    ]),
    ["outdoors", ["blue", "green", "character:samus"]],
  );
});

test("a chip with OR inside is a group", () => {
  assert.deepEqual(buildHydrusTags(["outdoors", '"blue eyes OR green eyes"']), [
    "outdoors",
    ["blue eyes", "green eyes"],
  ]);
  assert.deepEqual(buildHydrusTags(["[a] OR [b c]"]), [["a", "b c"]]);
});

test("groups can be chained with OR chips", () => {
  assert.deepEqual(buildHydrusTags(['"a OR b"', "OR", "c"]), [["a", "b", "c"]]);
});

test("negation inside groups", () => {
  assert.deepEqual(buildHydrusTags(['"-blurry OR highres"']), [
    ["-blurry", "highres"],
  ]);
  assert.deepEqual(buildHydrusTags(['-"a OR b"']), [["-a", "-b"]]);
});

test("stray ORs, lower-case or, duplicates", () => {
  assert.deepEqual(buildHydrusTags(["OR", "a", "OR"]), ["a"]);
  assert.deepEqual(buildHydrusTags(["rock", "or", "roll"]), [
    "rock",
    "or",
    "roll",
  ]);
  assert.deepEqual(buildHydrusTags(["a", "OR", "a"]), ["a"]);
  assert.deepEqual(buildHydrusTags(["a", "OR", "OR", "b"]), [["a", "b"]]);
});

test("names read groups back; flat lists name as before", () => {
  assert.equal(describeHydrusTags(["a", "b c"]), "a,b c");
  assert.equal(
    describeHydrusTags(["outdoors", ["blue eyes", "green eyes"]]),
    "outdoors,blue eyes OR green eyes",
  );
  assert.equal(describeHydrusTags("x"), null);
});
