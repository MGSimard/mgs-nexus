import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "astro/zod";
import { toWebp } from "../../scripts/webp.ts";
import { elements, parseHtml, textOf } from "./html.ts";
import { BOOKMARKS, postId, SNAPSHOTS, type Snapshot } from "./snapshots.ts";

// These addresses come off a web page and go into requests and ffmpeg, so only X's own media hosts are let through.
const mediaUrl = z.url({ protocol: /^https$/, hostname: /^(?:pbs|video)\.twimg\.com$/ });

// What .agents/skills/animus-bookmark/read-post.js returns.
const pageSchema = z.strictObject({
  url: z.url(),
  avatar: mediaUrl,
  text: z.string(),
  textLength: z.number(),
  images: z.array(
    z.union([
      z.strictObject({ src: mediaUrl, alt: z.string().optional() }),
      z.strictObject({ video: mediaUrl, still: z.number().nonnegative().optional() }),
    ])
  ),
  quotesAnotherPost: z.boolean(),
});
type Page = z.infer<typeof pageSchema>;
type Media = Page["images"][number];

const parsePage = (input: unknown): Page => {
  const { data, error } = pageSchema.safeParse(input);
  if (error) throw new Error(`This isn't what read-post.js returns:\n${z.prettifyError(error)}`);
  // An agent copies the text into the file by hand, and a lost line would otherwise go unnoticed.
  if (data.text.length !== data.textLength) {
    throw new Error(
      `The text of ${data.url} has ${data.text.length} characters, not ${data.textLength}. Copy it again.`
    );
  }
  return data;
};

const request = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return response;
};

const embedSchema = z.object({ author_name: z.string(), author_url: z.url(), html: z.string() });

// X publishes this one for anyone to use, without a key. It has no pictures and cuts long posts short.
const fetchEmbed = async (url: string) => {
  const response = await request(`https://publish.x.com/oembed?omit_script=1&url=${encodeURIComponent(url)}`);
  return embedSchema.parse(await response.json());
};

const embedText = (html: string) => {
  const paragraph = elements(parseHtml(html)).find(({ tagName }) => tagName === "p");
  if (!paragraph) throw new Error("X's embed has no text in it.");
  for (const element of elements(paragraph)) {
    if (element.tagName === "br") element.children = [{ type: "text", value: "\n" }];
    else if (element.tagName === "a" && /^pic\.(?:twitter|x)\.com\//.test(textOf(element))) element.children = [];
  }
  return textOf(paragraph).trim();
};

const linkTarget = async (link: string) => {
  const response = await fetch(link, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
  const target = response.headers.get("location");
  if (!target) throw new Error(`${link} doesn't say where it leads.`);
  return target;
};

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

const readText = async (html: string, page: Page, showsQuote: boolean) => {
  let text = embedText(html);
  let quotedId: string | undefined;
  const lastLink = /https:\/\/t\.co\/\w+$/.exec(text)?.[0];
  if (showsQuote && page.quotesAnotherPost && lastLink) {
    quotedId = /\/status\/(\d+)$/.exec(await linkTarget(lastLink))?.[1];
    if (quotedId) text = text.slice(0, -lastLink.length).trim();
  }
  if (text.endsWith("…")) {
    if (!flat(page.text).startsWith(flat(text.slice(0, -1)))) {
      throw new Error(`X cut ${page.url} short, and the text from its page doesn't begin the same way:\n${page.text}`);
    }
    text = page.text.trim();
  }
  for (const link of new Set(text.match(/https:\/\/t\.co\/\w+/g))) {
    const target = await linkTarget(link);
    text = text.replaceAll(link, () => target);
  }
  return { text, quotedId };
};

// A post's ID holds the millisecond it was posted, counted from X's own starting point.
const postDate = (id: string) => {
  const seconds = ((BigInt(id) >> 22n) + 1288834974657n) / 1000n;
  return new Date(Number(seconds) * 1000).toISOString();
};

const describe = async (page: Page, showsQuote: boolean) => {
  const { author_name, author_url, html } = await fetchEmbed(page.url);
  const { text, quotedId } = await readText(html, page, showsQuote);
  const handle = new URL(author_url).pathname.slice(1);
  return { name: author_name, handle, text, date: postDate(postId(page.url)), quotedId };
};

const run = (command: "ffmpeg" | "ffprobe", args: string[]) =>
  new Promise<Buffer>((done, fail) => {
    execFile(
      command,
      ["-v", "error", ...args],
      { encoding: "buffer", maxBuffer: 2 ** 28, timeout: 120_000, windowsHide: true },
      (error, output) => {
        if (error?.code === "ENOENT") fail(new Error(`A video's still needs ${command}, which isn't on the PATH.`));
        else if (error) fail(error);
        else done(output);
      }
    );
  });

// Halfway, because X's own picture for a video is often an almost blank first frame.
const halfway = async (video: string) => {
  const length = await run("ffprobe", ["-show_entries", "format=duration", "-of", "csv=p=0", video]);
  return Number(length.toString()) / 2;
};

const fetchFrame = async (video: string, at: number) => {
  const output = ["-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "pipe:1"];
  const frame = await run("ffmpeg", ["-ss", String(at), "-i", video, ...output]);
  if (!frame.length) throw new Error(`${video} has no frame at ${at} seconds.`);
  return frame;
};

const fetchImage = async (url: string) => Buffer.from(await (await request(url)).arrayBuffer());

const fetchMedia = async (media: Media) => {
  if ("video" in media) return fetchFrame(media.video, media.still ?? (await halfway(media.video)));
  const original = new URL(media.src);
  original.searchParams.set("name", "orig");
  return fetchImage(original.href);
};

const fetchFiles = async ({ avatar, images }: Page, prefix: string) => {
  const sources = [
    { file: `${prefix}avatar.webp`, data: fetchImage(avatar.replace(/_(?:mini|normal|bigger)(?=\.\w+$)/, "_400x400")) },
    ...images.map((media, i) => ({ file: `${prefix}${i + 1}.webp`, data: fetchMedia(media) })),
  ];
  const files = await Promise.all(
    sources.map(async ({ file, data }) => ({ file, data: await toWebp(await data).toBuffer() }))
  );
  const pictures = images.map((media, i) => ({
    src: `./${prefix}${i + 1}.webp`,
    // "Image" is what X's page says for a picture nobody described.
    ...("src" in media && media.alt && media.alt !== "Image" && { alt: media.alt }),
    ...("video" in media && { video: true as const }),
  }));
  return { files, avatar: `./${prefix}avatar.webp`, images: pictures };
};

const capture = async (page: Page, { name, handle, text, date }: Awaited<ReturnType<typeof describe>>, prefix = "") => {
  const { files, avatar, images } = await fetchFiles(page, prefix);
  return { files, content: { name, handle, avatar, text, date, images } };
};

const addToList = async (root: string, id: string, handle: string) => {
  const path = join(root, BOOKMARKS);
  const list = await readFile(path, "utf8");
  const start = "SavedBookmark[] = [\n";
  if (!list.includes(start)) throw new Error(`${BOOKMARKS} has no list to add the bookmark to.`);
  const entry = `  { url: "https://x.com/${handle}/status/${id}" },\n`;
  // Written even when the post is already in it, because saving this file is what makes the dev server show changes.
  await writeFile(path, list.includes(`/status/${id}"`) ? list : list.replace(start, () => start + entry));
};

export const saveBookmark = async (root: string, input: unknown, quotedInput?: unknown) => {
  const page = parsePage(input);
  const quotedPage = quotedInput === undefined ? undefined : parsePage(quotedInput);
  const post = await describe(page, true);
  const { quotedId } = post;
  if (page.quotesAnotherPost && !quotedPage) {
    const quoted = quotedId ? `https://x.com/i/status/${quotedId}` : "another post, which you can open from its card";
    throw new Error(`${page.url} quotes ${quoted}. Read that page too and pass it as the second file.`);
  }
  if (quotedPage && quotedId && postId(quotedPage.url) !== quotedId) {
    throw new Error(`${page.url} quotes https://x.com/i/status/${quotedId}, not ${quotedPage.url}.`);
  }
  const { files, content } = await capture(page, post);
  const snapshot: Snapshot = content;
  if (quotedPage) {
    const quotedPost = await describe(quotedPage, false);
    const quote = await capture(quotedPage, quotedPost, "quote-");
    files.push(...quote.files);
    snapshot.quote = { url: `https://x.com/${quotedPost.handle}/status/${postId(quotedPage.url)}`, ...quote.content };
  }
  const id = postId(page.url);
  const folder = join(root, SNAPSHOTS, id);
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  await Promise.all(files.map(({ file, data }) => writeFile(join(folder, file), data)));
  await writeFile(join(folder, "snapshot.json"), `${JSON.stringify(snapshot, null, 2)}\n`);
  await addToList(root, id, post.handle);
  return snapshot;
};
