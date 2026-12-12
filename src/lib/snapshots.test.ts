import sharp from "sharp";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createFolder } from "../../scripts/fixture.ts";
import { readBookmarks, saveMissing } from "./snapshots.ts";

const bookmark = { url: "https://x.com/ada/status/1900000000000000001" };
const AVATAR = "https://pbs.twimg.com/profile_images/1/ada";
const CHART = "https://pbs.twimg.com/media/chart.jpg";
const DESK = "https://pbs.twimg.com/media/desk.jpg";

const post = {
  __typename: "Tweet",
  text: "Two steps &amp; done:\n\n1. Draw\n2. Ship https://t.co/media",
  created_at: "2026-03-08T21:00:07.000Z",
  user: { name: "Ada", screen_name: "ada", profile_image_url_https: `${AVATAR}_normal.png` },
  entities: { media: [{ url: "https://t.co/media" }] },
  mediaDetails: [
    { type: "photo", media_url_https: CHART, ext_alt_text: "A rising chart" },
    { type: "photo", media_url_https: DESK },
  ],
};

const snapshot = {
  name: "Ada",
  handle: "ada",
  avatar: "./avatar.webp",
  text: "Two steps & done:\n\n1. Draw\n2. Ship",
  date: "2026-03-08T21:00:07.000Z",
  images: [{ src: "./1.webp", alt: "A rising chart" }, { src: "./2.webp" }],
};

const picture = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#c0fe04" } })
  .jpeg()
  .toBuffer();

let x: { post: typeof post; images: Set<string> };
let dir: string;

beforeEach(() => {
  dir = createFolder();
  x = { post, images: new Set([`${AVATAR}_400x400.png`, CHART, DESK]) };
  vi.stubGlobal("fetch", async (input: string) => {
    const { origin, pathname, searchParams } = new URL(input);
    if (pathname === "/tweet-result" && searchParams.get("id") === "1900000000000000001") return Response.json(x.post);
    return x.images.has(origin + pathname)
      ? new Response(new Uint8Array(picture))
      : new Response(null, { status: 404 });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const read = async () => (await readBookmarks(dir, [bookmark])).map((saved) => saved.snapshot);

test("a new bookmark keeps its line breaks, loses its own media link and has local images", async () => {
  expect(await saveMissing(dir, [bookmark])).toEqual([]);
  expect(await read()).toEqual([snapshot]);
});

test("a saved bookmark keeps its content when X later returns something different", async () => {
  await saveMissing(dir, [bookmark]);
  x.post = { ...post, text: "Edited", mediaDetails: [] };
  await saveMissing(dir, [bookmark]);
  expect(await read()).toEqual([snapshot]);
});

test("a save that fails on one image is reported by URL, keeps nothing, and succeeds on the next attempt", async () => {
  x.images.delete(DESK);
  expect(await saveMissing(dir, [bookmark])).toEqual([expect.stringContaining(bookmark.url)]);
  await expect(readBookmarks(dir, [])).resolves.toEqual([]);
  x.images.add(DESK);
  expect(await saveMissing(dir, [bookmark])).toEqual([]);
  expect(await read()).toEqual([snapshot]);
});

test("reading fails and names a bookmark that has no Snapshot", async () => {
  await expect(read()).rejects.toThrow(bookmark.url);
});

test("reading fails and names a Snapshot that has no bookmark", async () => {
  await saveMissing(dir, [bookmark]);
  await expect(readBookmarks(dir, [])).rejects.toThrow("1900000000000000001");
});
