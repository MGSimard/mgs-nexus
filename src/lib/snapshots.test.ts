import { join, resolve } from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createFixture } from "../../scripts/fixture.ts";
import { saveBookmark } from "./save-bookmark.ts";
import { readBookmarks } from "./snapshots.ts";

const ffmpeg = vi.hoisted(() => ({ outputs: new Map<string, Buffer>() }));

vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:child_process")>()),
  execFile: (command: string, args: string[], _: object, done: (error: null, output: Buffer) => void) => {
    const at = args.includes("-ss") ? ` ${args[args.indexOf("-ss") + 1]}` : "";
    const video = args.find((arg) => arg.startsWith("https:"));
    done(null, ffmpeg.outputs.get(`${command} ${video}${at}`) ?? Buffer.alloc(0));
  },
}));

const SCRIPT = resolve(import.meta.dirname, "../../scripts/bookmark.ts");
const LIST = "src/content/intel/bookmarks.ts";
const DIR = "src/content/intel/bookmarks";
const AVATAR = "https://pbs.twimg.com/profile_images/1/ada";
const CHART = "https://pbs.twimg.com/media/chart";
const DESK = "https://pbs.twimg.com/media/desk";
const DEMO = "https://video.twimg.com/amplify_video/1/pl/demo.m3u8";

// The dates X gives for these two IDs are 2019-12-31T19:26:16Z and 2025-06-08T16:20:32Z.
const bookmark = { url: "https://x.com/ada/status/1212092628029698048" };
const quotedUrl = "https://x.com/grace/status/1931748187435372872";

const embed = (name: string, html: string) => ({
  author_name: name,
  author_url: `https://x.com/${name.toLowerCase()}`,
  html: `<blockquote><p lang="en" dir="ltr">${html}</p>&mdash; ${name} <a href="https://x.com/">June 8</a></blockquote>`,
});
const link = (address: string, label = address) => `<a href="${address}">${label}</a>`;

const page = (url: string, text: string, rest: object = {}) => ({
  url,
  avatar: `${AVATAR}_normal.png`,
  text,
  textLength: text.length,
  images: [] as object[],
  quotesAnotherPost: false,
  ...rest,
});
const postPage = page(bookmark.url, "Two steps & done: https://t.co/docs\n\n1. Draw\n2. Ship", {
  images: [
    { src: `${CHART}?format=jpg&name=small`, alt: "A rising chart" },
    { src: `${DESK}?format=jpg&name=small`, alt: "Image" },
  ],
});

const snapshot = {
  name: "Ada",
  handle: "ada",
  avatar: "./avatar.webp",
  text: "Two steps & done: https://ada.dev/docs?a=1&b=2\n\n1. Draw\n2. Ship",
  date: "2019-12-31T19:26:16.000Z",
  images: [{ src: "./1.webp", alt: "A rising chart" }, { src: "./2.webp" }],
};

const picture = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#c0fe04" } })
  .png()
  .toBuffer();

let root: string;
let savedList: () => string;
let x: { embeds: Map<string, object>; images: Set<string> };

beforeEach(() => {
  const repo = createFixture(SCRIPT, { [LIST]: `const bookmarks: SavedBookmark[] = [\n  { url: "older" },\n];\n` });
  root = repo.dir;
  savedList = () => repo.read(LIST);
  x = {
    embeds: new Map([
      [
        bookmark.url,
        embed(
          "Ada",
          `Two steps &amp; done: ${link("https://t.co/docs")}<br><br>1. Draw<br>2. Ship ${link("https://t.co/media", "pic.twitter.com/media")}`
        ),
      ],
      [quotedUrl, embed("Grace", "The original")],
    ]),
    images: new Set([`${AVATAR}_400x400.png`, `${CHART}?format=jpg&name=orig`, `${DESK}?format=jpg&name=orig`]),
  };
  ffmpeg.outputs = new Map([
    [`ffprobe ${DEMO}`, Buffer.from("8.0\n")],
    [`ffmpeg ${DEMO} 4`, picture],
  ]);
  const targets = new Map([
    ["https://t.co/docs", "https://ada.dev/docs?a=1&b=2"],
    ["https://t.co/quoted", "https://twitter.com/grace/status/1931748187435372872"],
  ]);
  vi.stubGlobal("fetch", async (input: string) => {
    const target = targets.get(input);
    if (target) return new Response(null, { status: 301, headers: { location: target } });
    const { hostname, searchParams } = new URL(input);
    const found = hostname === "publish.x.com" && x.embeds.get(searchParams.get("url") ?? "");
    if (found) return Response.json(found);
    return x.images.has(input) ? new Response(new Uint8Array(picture)) : new Response(null, { status: 404 });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const read = async () => (await readBookmarks(join(root, DIR), [bookmark])).map((saved) => saved.snapshot);

test("a saved post keeps its line breaks, loses its picture link, spells out its other links and is listed first", async () => {
  await saveBookmark(root, postPage);
  expect(await read()).toEqual([snapshot]);
  expect(savedList()).toBe(
    `const bookmarks: SavedBookmark[] = [\n  { url: "${bookmark.url}" },\n  { url: "older" },\n];\n`
  );
});

test("a post X cuts short is saved again with its page's full text, and is listed once", async () => {
  await saveBookmark(root, postPage);
  x.embeds.set(bookmark.url, embed("Ada", `Read ${link("https://t.co/docs")}<br><br>then…`));
  await saveBookmark(root, page(bookmark.url, "Read https://t.co/docs\n\nthen draw."));
  expect((await read())[0]?.text).toBe("Read https://ada.dev/docs?a=1&b=2\n\nthen draw.");
  expect(savedList().split(bookmark.url)).toHaveLength(2);
});

test("a save that can't be trusted or finished names the problem and keeps the earlier Snapshot", async () => {
  await saveBookmark(root, postPage);
  await expect(saveBookmark(root, { ...postPage, textLength: 999 })).rejects.toThrow("999");
  x.images.delete(`${DESK}?format=jpg&name=orig`);
  await expect(saveBookmark(root, postPage)).rejects.toThrow("404");
  x.embeds.set(bookmark.url, embed("Ada", "Something longer…"));
  await expect(saveBookmark(root, page(bookmark.url, "Another post"))).rejects.toThrow("Another post");
  expect(await read()).toEqual([snapshot]);
});

test("a post with a video and a quote keeps the frame halfway through it and the post it quotes", async () => {
  x.embeds.set(bookmark.url, embed("Ada", `Watch this ${link("https://t.co/quoted")}`));
  const quoting = page(bookmark.url, "Watch this", { images: [{ video: DEMO }], quotesAnotherPost: true });
  await expect(saveBookmark(root, quoting)).rejects.toThrow("1931748187435372872");
  await saveBookmark(root, quoting, page(quotedUrl, "The original"));
  expect(await read()).toEqual([
    {
      ...snapshot,
      text: "Watch this",
      images: [{ src: "./1.webp", video: true }],
      quote: {
        url: quotedUrl,
        name: "Grace",
        handle: "grace",
        avatar: "./quote-avatar.webp",
        text: "The original",
        date: "2025-06-08T16:20:32.000Z",
        images: [],
      },
    },
  ]);
});

test("reading fails and names a bookmark that has no Snapshot", async () => {
  await expect(read()).rejects.toThrow(bookmark.url);
});

test("reading fails and names a Snapshot that has no bookmark", async () => {
  await saveBookmark(root, postPage);
  await expect(readBookmarks(join(root, DIR), [])).rejects.toThrow("1212092628029698048");
});
