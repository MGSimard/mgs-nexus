const tags = [] as const satisfies readonly string[];

type SavedBookmark = {
  url: string;
  tags?: readonly (typeof tags)[number][];
};

export const bookmarks: readonly SavedBookmark[] = [
  { url: "https://x.com/creativemints/status/2075616508655354265" },
  { url: "https://x.com/artofallan/status/2042862642705109051" },
  { url: "https://x.com/yahyavision/status/2077383932992266268" },
  { url: "https://x.com/iamncdai/status/2025198433435615341" },
  { url: "https://x.com/BenjDicken/status/2034411709277081912" },
];
