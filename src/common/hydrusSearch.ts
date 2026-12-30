// Turns the Hydrus source dialog's tag chips into the tag list Hydrus's
// /get_files/search_files takes, with OR groups. No imports, so test/ can
// load this file directly.
//
// Hydrus ANDs the items of the list; an item that is itself a list is an OR
// of its entries: ["outdoors", ["blue eyes", "green eyes"]].
// OR is written in capitals, as in the Hydrus client's own search box:
// - a chip that is just OR joins the chips on either side of it into one
//   group (pick a tag, add OR, pick another);
// - a chip with " OR " inside, e.g. typed in quotes as
//   "blue eyes OR green eyes", is split into a group.

export type HydrusTag = string | string[];

/** The OR keyword. Lower-case "or" stays a tag. */
export const HYDRUS_OR = "OR";

/**
 * A chip as a Hydrus tag: library tags come wrapped in [brackets], typed text
 * in "quotes" or 'quotes' (which keep multi-word tags in one chip); a leading
 * "-" (negation) is kept in front.
 */
export function cleanHydrusChip(chip: string): string {
  let tag = chip.trim();
  let negated = false;
  if (tag.startsWith("-")) {
    negated = true;
    tag = tag.substring(1).trim();
  }
  for (const [open, close] of [
    ["[", "]"],
    ['"', '"'],
    ["'", "'"],
  ]) {
    if (tag.length >= 2 && tag.startsWith(open) && tag.endsWith(close)) {
      tag = tag.substring(1, tag.length - 1).trim();
      break;
    }
  }
  return tag.length ? (negated ? "-" + tag : tag) : "";
}

const OR_SPLIT = /\s+OR\s+/;

function alternatives(chip: string): string[] {
  let text = chip.trim();
  // Quotes around the whole chip go first: they may hold a whole group. A
  // "-" in front of quotes negates each alternative ("-a" OR "-b").
  let negate = "";
  const quoted = /^(-?)\s*(["'])([\s\S]*)\2$/.exec(text);
  if (quoted && OR_SPLIT.test(quoted[3])) {
    negate = quoted[1];
    text = quoted[3];
  }
  return text
    .split(OR_SPLIT)
    .map((part) => cleanHydrusChip(part))
    .filter((part) => part.length && part !== HYDRUS_OR)
    .map((part) => (negate && !part.startsWith("-") ? negate + part : part));
}

/** The tag list for a search: chips ANDed, OR groups as nested lists. */
export function buildHydrusTags(chips: string[]): HydrusTag[] {
  const items: string[][] = [];
  let joinNext = false;
  for (const chip of chips) {
    if (chip.trim() === HYDRUS_OR) {
      // Joins the next chip to the previous item; ignored at the start.
      joinNext = items.length > 0;
      continue;
    }
    const alts = alternatives(chip);
    if (!alts.length) continue;
    if (joinNext) {
      items[items.length - 1].push(...alts);
    } else {
      items.push(alts);
    }
    joinNext = false;
  }
  return items.map((alts) => {
    const unique = [...new Set(alts)];
    return unique.length == 1 ? unique[0] : unique;
  });
}

/** A short name for a search's tag list: "outdoors,blue eyes OR green eyes". */
export function describeHydrusTags(tags: unknown): string | null {
  if (!Array.isArray(tags)) return null;
  return tags
    .map((t) =>
      Array.isArray(t) ? t.map(String).join(" " + HYDRUS_OR + " ") : String(t),
    )
    .join(",");
}
