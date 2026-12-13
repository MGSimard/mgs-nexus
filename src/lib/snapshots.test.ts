import sharp from "sharp";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createFolder } from "../../scripts/fixture.ts";
import { readBookmarks, saveMissing } from "./snapshots.ts";

const ffmpeg = vi.hoisted(() => ({ frames: new Map<string, Buffer>() }));

vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:child_process")>()),
  execFile: (_: string, args: string[], __: object, done: (error: null, frame: Buffer) => void) =>
    done(
      null,
      ffmpeg.frames.get(`${args[args.indexOf("-i") + 1]} ${args[args.indexOf("-ss") + 1]}`) ?? Buffer.alloc(0)
    ),
}));

const bookmark = { url: "https://x.com/ada/status/1900000000000000001" };
const AVATAR = "https://pbs.twimg.com/profile_images/1/ada";
const CHART = "https://pbs.twimg.com/media/chart.jpg";
const DESK = "https://pbs.twimg.com/media/desk.jpg";

const DEMO = "https://pbs.twimg.com/amplify_video_thumb/1/img/demo.jpg";
const ENCORE = "https://pbs.twimg.com/amplify_video_thumb/2/img/encore.jpg";
const DEMO_FILE = "https://video.twimg.com/amplify_video/1/large.mp4";

const post = {
  __typename: "Tweet",
  id_str: "1900000000000000001",
  text: "Two steps &amp; done: https://t.co/docs\n\n1. Draw\n2. Ship https://t.co/media",
  created_at: "2026-03-08T21:00:07.000Z",
  user: { name: "Ada", screen_name: "ada", profile_image_url_https: `${AVATAR}_normal.png` },
  entities: {
    media: [{ url: "https://t.co/media" }],
    urls: [{ url: "https://t.co/docs", expanded_url: "https://ada.dev/docs?a=1&b=2" }],
  },
  mediaDetails: [
    { type: "photo", media_url_https: CHART, ext_alt_text: "A rising chart" },
    { type: "photo", media_url_https: DESK },
  ],
};

const snapshot = {
  name: "Ada",
  handle: "ada",
  avatar: "./avatar.webp",
  text: "Two steps & done: https://ada.dev/docs?a=1&b=2\n\n1. Draw\n2. Ship",
  date: "2026-03-08T21:00:07.000Z",
  images: [{ src: "./1.webp", alt: "A rising chart" }, { src: "./2.webp" }],
};

const videoPost = {
  ...post,
  text: "Watch both and then https://t.co/media",
  entities: { media: [{ url: "https://t.co/media" }] },
  note_tweet: { id: "1" },
  quoted_tweet: { id_str: "1800000000000000001" },
  mediaDetails: [
    {
      type: "video",
      media_url_https: DEMO,
      video_info: {
        duration_millis: 8000,
        variants: [
          { content_type: "application/x-mpegURL", url: "https://video.twimg.com/amplify_video/1/list.m3u8" },
          { content_type: "video/mp4", bitrate: 256000, url: "https://video.twimg.com/amplify_video/1/small.mp4" },
          { content_type: "video/mp4", bitrate: 2176000, url: DEMO_FILE },
        ],
      },
    },
    { type: "animated_gif", media_url_https: ENCORE, video_info: { variants: [] } },
  ],
};

const quotedPost = {
  ...post,
  id_str: "1800000000000000001",
  text: "The original https://t.co/desk",
  created_at: "2026-03-01T09:00:00.000Z",
  user: { name: "Grace", screen_name: "grace", profile_image_url_https: `${AVATAR}_normal.png` },
  entities: { media: [{ url: "https://t.co/desk" }] },
  mediaDetails: [{ type: "photo", media_url_https: DESK }],
};

const videoSnapshot = {
  name: "Ada",
  handle: "ada",
  avatar: "./avatar.webp",
  text: "Watch both and then",
  cutOff: true,
  date: "2026-03-08T21:00:07.000Z",
  images: [
    { src: "./1.webp", video: true },
    { src: "./2.webp", video: true },
  ],
  quote: {
    url: "https://x.com/grace/status/1800000000000000001",
    name: "Grace",
    handle: "grace",
    avatar: "./quote-avatar.webp",
    text: "The original",
    date: "2026-03-01T09:00:00.000Z",
    images: [{ src: "./quote-1.webp" }],
  },
};

const picture = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#c0fe04" } })
  .jpeg()
  .toBuffer();

let x: { post: object; images: Set<string> };
let dir: string;

beforeEach(() => {
  dir = createFolder();
  x = { post, images: new Set([`${AVATAR}_400x400.png`, CHART, DESK, ENCORE]) };
  ffmpeg.frames = new Map([
    [`${DEMO_FILE} 4`, picture],
    [`${DEMO_FILE} 3.5`, picture],
  ]);
  vi.stubGlobal("fetch", async (input: string) => {
    const { origin, pathname, searchParams } = new URL(input);
    if (pathname === "/tweet-result" && searchParams.get("id") === "1900000000000000001") return Response.json(x.post);
    if (pathname === "/tweet-result" && searchParams.get("id") === "1800000000000000001")
      return Response.json(quotedPost);
    return x.images.has(origin + pathname)
      ? new Response(new Uint8Array(picture))
      : new Response(null, { status: 404 });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const read = async () => (await readBookmarks(dir, [bookmark])).map((saved) => saved.snapshot);

test("a new bookmark keeps its line breaks, loses its own media link, spells out its other links and has local images", async () => {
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

test("a cut-off post keeps the frame halfway through its video, X's picture of its GIF, and the post it quotes", async () => {
  x.post = videoPost;
  expect(await saveMissing(dir, [bookmark])).toEqual([]);
  expect(await read()).toEqual([videoSnapshot]);
});

test("a new timestamp replaces only its still, and one past the video's end changes nothing", async () => {
  x.post = videoPost;
  await saveMissing(dir, [bookmark]);
  x.post = { ...videoPost, text: "Edited", quoted_tweet: undefined };
  const timed = { ...bookmark, still: 3.5 };
  await expect(readBookmarks(dir, [timed])).rejects.toThrow(bookmark.url);
  expect(await saveMissing(dir, [timed])).toEqual([]);
  const retimed = {
    ...videoSnapshot,
    images: [{ src: "./1-3.5s.webp", video: true, at: 3.5 }, videoSnapshot.images[1]],
  };
  expect((await readBookmarks(dir, [timed])).map((saved) => saved.snapshot)).toEqual([retimed]);
  expect(await saveMissing(dir, [{ ...bookmark, still: 99 }])).toEqual([expect.stringContaining("99 seconds")]);
  expect((await readBookmarks(dir, [timed])).map((saved) => saved.snapshot)).toEqual([retimed]);
});
