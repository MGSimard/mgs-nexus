import { expect, test } from "vitest";
import { filterItem, matchesFilter, readFilter } from "./list-filter.ts";

const tags = ["css", "motion", "react"];
const items = {
  "React Spring": filterItem(["React Spring", "https://react-spring.dev"], ["motion", "react"]),
  Motion: filterItem(["Motion", "https://motion.dev"], ["css", "motion", "react"]),
  "Anime.js": filterItem(["Anime.js", "https://animejs.com"], ["motion"]),
  Grainrad: filterItem(["Grainrad", "https://grainrad.com"], []),
};

test.each([
  ["several tags keep only items that have all of them", "?tag=react&tag=motion", ["React Spring", "Motion"]],
  ["tags combine with a search", "?q=SPRING&tag=motion", ["React Spring"]],
  ["a search matches a tag's name", "?q=css", ["Motion"]],
  ["an unknown tag is ignored", "?tag=gone&tag=css", ["Motion"]],
  ["an unknown tag on its own keeps every item", "?tag=gone", ["React Spring", "Motion", "Anime.js", "Grainrad"]],
])("%s", (_, query, expected) => {
  const filter = readFilter(new URLSearchParams(query), tags);
  const kept = Object.entries(items).filter(([, item]) => matchesFilter(item, filter));
  expect(kept.map(([name]) => name)).toEqual(expected);
});
