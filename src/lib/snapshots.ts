import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "astro/zod";
import sharp from "sharp";
import { toWebp } from "../../scripts/webp.ts";

export const SNAPSHOTS = "src/content/intel/bookmarks";

export type Bookmark = { url: string; still?: number | readonly (number | null)[] };

const contentSchema = <Image extends z.ZodType>(image: Image) =>
  z.strictObject({
    name: z.string().min(1),
    handle: z.string().min(1),
    avatar: image,
    text: z.string(),
    cutOff: z.literal(true).optional(),
    date: z.iso.datetime(),
    images: z.array(
      z.strictObject({
        src: image,
        alt: z.string().min(1).optional(),
        video: z.literal(true).optional(),
        at: z.number().nonnegative().optional(),
      })
    ),
  });

export const snapshotSchema = <Image extends z.ZodType>(image: Image) =>
  contentSchema(image).extend({ quote: contentSchema(image).extend({ url: z.url() }).optional() });

const storedSchema = snapshotSchema(z.string());
type Snapshot = z.infer<typeof storedSchema>;
type Content = Omit<Snapshot, "quote">;

const mediaSchema = z.object({
  type: z.string(),
  media_url_https: z.url(),
  ext_alt_text: z.string().nullish(),
  video_info: z
    .object({
      duration_millis: z.number().positive().optional(),
      variants: z.array(z.object({ content_type: z.string(), bitrate: z.number().default(0), url: z.url() })),
    })
    .optional(),
});
type Media = z.infer<typeof mediaSchema>;

const postSchema = z.object({
  id_str: z.string(),
  text: z.string(),
  created_at: z.iso.datetime(),
  user: z.object({ name: z.string(), screen_name: z.string(), profile_image_url_https: z.url() }),
  entities: z.object({
    media: z.array(z.object({ url: z.string() })).default([]),
    urls: z.array(z.object({ url: z.string(), expanded_url: z.string() })).default([]),
  }),
  mediaDetails: z.array(mediaSchema).default([]),
  quoted_tweet: z.object({ id_str: z.string() }).optional(),
  note_tweet: z.unknown().optional(),
});
type Post = z.infer<typeof postSchema>;

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

const postId = (url: string) => {
  const id = /^https:\/\/(?:x|twitter)\.com\/\w+\/status\/(\d+)/.exec(url)?.[1];
  if (!id) throw new Error("this isn't the URL of a post on X.");
  return id;
};

const request = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return response;
};

// X's public embed endpoint. It's unofficial and may stop working, which would only stop new saves.
const fetchPost = async (id: string): Promise<Post> => {
  const token = ((Number(id) / 1e15) * Math.PI).toString(36).replace(/0+|\./g, "");
  const response = await request(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=${token}&lang=en`);
  const payload: unknown = await response.json();
  const { __typename: type } = z.object({ __typename: z.string() }).parse(payload);
  if (type !== "Tweet") throw new Error(`X returned a ${type} instead of the post.`);
  return postSchema.parse(payload);
};

const fetchImage = async (url: string) => {
  const response = await request(url);
  return toWebp(Buffer.from(await response.arrayBuffer())).toBuffer();
};

const fetchFrame = (media: Media, at: number) => {
  const [video] = (media.video_info?.variants ?? [])
    .filter(({ content_type }) => content_type === "video/mp4")
    .sort((a, b) => b.bitrate - a.bitrate);
  if (!video) throw new Error("X gave no video file to take a frame from.");
  const output = ["-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "pipe:1"];
  return new Promise<Buffer>((done, fail) => {
    execFile(
      "ffmpeg",
      ["-v", "error", "-ss", String(at), "-i", video.url, ...output],
      { encoding: "buffer", maxBuffer: 2 ** 28, timeout: 120_000, windowsHide: true },
      (error, frame) => {
        if (error?.code === "ENOENT") {
          fail(new Error("a video's still needs ffmpeg, which isn't on the PATH."));
        } else if (error) fail(error);
        else if (!frame.length) fail(new Error(`its video has no frame at ${at} seconds.`));
        else done(frame);
      }
    );
  });
};

const isVideo = ({ type }: Media) => type !== "photo";

// X's own picture for a video is often an almost blank first frame. A GIF comes without a length, so it keeps X's.
const halfway = ({ video_info }: Media) => video_info?.duration_millis && video_info.duration_millis / 2000;

const fetchMedia = async (media: Media, at = halfway(media)) =>
  at === undefined ? fetchImage(`${media.media_url_https}?name=orig`) : toWebp(await fetchFrame(media, at)).toBuffer();

const stillsOf = ({ still }: Bookmark, videos: number) => {
  const stills = [still ?? []].flat().map((at) => at ?? undefined);
  if (stills.length > videos) throw new Error(`it has ${stills.length} timestamps but ${videos} videos.`);
  return Array.from({ length: videos }, (_, i) => stills[i]);
};

const readableText = ({ text, entities, quoted_tweet }: Post, showsQuote: boolean) => {
  const quoteLink =
    showsQuote && entities.urls.find(({ expanded_url }) => expanded_url.endsWith(`/status/${quoted_tweet?.id_str}`));
  let own = text.trim();
  for (const link of [entities.media[0]?.url, quoteLink && quoteLink.url]) {
    if (link && own.endsWith(link)) own = own.slice(0, -link.length).trim();
  }
  const decoded = own.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  return entities.urls.reduce((result, { url, expanded_url }) => result.replaceAll(url, () => expanded_url), decoded);
};

const filePrefix = (isQuote: boolean) => (isQuote ? "quote-" : "");

// The timestamp is in the name so that a new still never shows the browser's saved copy of the old one.
const fileName = (isQuote: boolean, position: number, at?: number) =>
  `${filePrefix(isQuote)}${position}${at === undefined ? "" : `-${at}s`}.webp`;

const capture = async (post: Post, stills: (number | undefined)[], isQuote: boolean) => {
  const { user, created_at, mediaDetails, note_tweet } = post;
  const remaining = [...stills];
  const media = mediaDetails.map((item, i) => {
    const at = isVideo(item) ? remaining.shift() : undefined;
    return { item, at, file: fileName(isQuote, i + 1, at) };
  });
  const avatarFile = `${filePrefix(isQuote)}avatar.webp`;
  const avatarUrl = user.profile_image_url_https.replace(/_normal(?=\.\w+$)/, "_400x400");
  const files = await Promise.all([
    fetchImage(avatarUrl).then((data) => ({ file: avatarFile, data })),
    ...media.map(async ({ item, at, file }) => ({ file, data: await fetchMedia(item, at) })),
  ]);
  const content: Content = {
    name: user.name,
    handle: user.screen_name,
    avatar: `./${avatarFile}`,
    text: readableText(post, !isQuote),
    ...(note_tweet !== undefined && { cutOff: true }),
    date: created_at,
    images: media.map(({ item, at, file }) => ({
      src: `./${file}`,
      ...(item.ext_alt_text && { alt: item.ext_alt_text }),
      ...(isVideo(item) && { video: true }),
      ...(at !== undefined && { at }),
    })),
  };
  return { content, files };
};

const writeSnapshot = (folder: string, snapshot: Snapshot) =>
  writeFile(join(folder, "snapshot.json"), `${JSON.stringify(snapshot, null, 2)}\n`);

const save = async (folder: string, id: string, bookmark: Bookmark) => {
  const post = await fetchPost(id);
  // Asked for on its own, because the copy inside the post doesn't say whether X cut it short.
  const quoted = post.quoted_tweet && (await fetchPost(post.quoted_tweet.id_str));
  const ownVideos = post.mediaDetails.filter(isVideo).length;
  const stills = stillsOf(bookmark, ownVideos + (quoted?.mediaDetails.filter(isVideo).length ?? 0));
  const own = await capture(post, stills.slice(0, ownVideos), false);
  const quote = quoted && (await capture(quoted, stills.slice(ownVideos), true));
  const snapshot: Snapshot = {
    ...own.content,
    ...(quoted &&
      quote && {
        quote: { url: `https://x.com/${quoted.user.screen_name}/status/${quoted.id_str}`, ...quote.content },
      }),
  };
  await rm(folder, { recursive: true, force: true });
  try {
    await mkdir(folder, { recursive: true });
    const files = [...own.files, ...(quote?.files ?? [])];
    await Promise.all(files.map(({ file, data }) => writeFile(join(folder, file), data)));
    // Last, because a folder without snapshot.json counts as not saved, so an interrupted save is done again.
    await writeSnapshot(folder, snapshot);
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
};

const parseSnapshot = async (folder: string) =>
  storedSchema.parse(JSON.parse(await readFile(join(folder, "snapshot.json"), "utf8")));

const changedStills = (snapshot: Snapshot, bookmark: Bookmark) => {
  const videosOf = (content: Content | undefined, isQuote: boolean) =>
    (content?.images ?? []).flatMap((image, i) => (image.video ? [{ image, index: i, isQuote }] : []));
  const videos = [...videosOf(snapshot, false), ...videosOf(snapshot.quote, true)];
  const stills = stillsOf(bookmark, videos.length);
  return videos.map((video, i) => ({ ...video, at: stills[i] })).filter(({ image, at }) => image.at !== at);
};

const replaceStills = async (folder: string, id: string, bookmark: Bookmark) => {
  const snapshot = await parseSnapshot(folder);
  const changes = changedStills(snapshot, bookmark);
  if (!changes.length) return;
  const own = changes.some(({ isQuote }) => !isQuote) ? await fetchPost(id) : undefined;
  const quote =
    snapshot.quote && changes.some(({ isQuote }) => isQuote) ? await fetchPost(postId(snapshot.quote.url)) : undefined;
  const replacements = await Promise.all(
    changes.map(async ({ image, index, isQuote, at }) => {
      const media = (isQuote ? quote : own)?.mediaDetails[index];
      if (!media || !isVideo(media)) throw new Error("X no longer has the video its still comes from.");
      const file = fileName(isQuote, index + 1, at);
      return { image, at, file, data: await fetchMedia(media, at) };
    })
  );
  const replaced = replacements.map(({ image }) => image.src);
  for (const { image, at, file, data } of replacements) {
    await writeFile(join(folder, file), data);
    image.src = `./${file}`;
    if (at === undefined) delete image.at;
    else image.at = at;
  }
  await writeSnapshot(folder, snapshot);
  await Promise.all(replaced.map((src) => rm(join(folder, src), { force: true })));
};

// The only code that contacts X, and only the dev server calls it. The build reads what's already saved, so X being
// down can't stop a deploy.
export const saveMissing = async (dir: string, bookmarks: readonly Bookmark[]): Promise<string[]> => {
  const problems: string[] = [];
  for (const bookmark of bookmarks) {
    try {
      const id = postId(bookmark.url);
      const folder = join(dir, id);
      if (existsSync(join(folder, "snapshot.json"))) await replaceStills(folder, id, bookmark);
      else await save(folder, id, bookmark);
    } catch (error) {
      problems.push(`${bookmark.url} wasn't saved: ${reason(error)}`);
    }
  }
  return problems;
};

const readSnapshot = async (folder: string) => {
  if (!existsSync(join(folder, "snapshot.json"))) {
    throw new Error("it has no Snapshot. The dev server saves missing ones.");
  }
  const snapshot = await parseSnapshot(folder);
  const contents = [snapshot, ...(snapshot.quote ? [snapshot.quote] : [])];
  for (const src of contents.flatMap(({ avatar, images }) => [avatar, ...images.map((image) => image.src)])) {
    try {
      await sharp(await readFile(join(folder, src)))
        .resize(1)
        .toBuffer();
    } catch (error) {
      throw new Error(`its image ${src} can't be read: ${reason(error)}`);
    }
  }
  return snapshot;
};

export const readBookmarks = async (
  dir: string,
  bookmarks: readonly Bookmark[],
  tolerate?: (problem: string) => void
) => {
  const problems: string[] = [];
  const known = new Set<string>();
  const saved: { id: string; url: string; snapshot: Snapshot }[] = [];
  for (const bookmark of bookmarks) {
    const { url } = bookmark;
    try {
      const id = postId(url);
      known.add(id);
      const snapshot = await readSnapshot(join(dir, id));
      saved.push({ id, url, snapshot });
      if (changedStills(snapshot, bookmark).length) {
        problems.push(`${url} has a still from another timestamp. The dev server replaces it.`);
      }
    } catch (error) {
      problems.push(`${url} can't be shown: ${reason(error)}`);
    }
  }
  const folders = existsSync(dir) ? await readdir(dir, { withFileTypes: true }) : [];
  for (const folder of folders) {
    if (folder.isDirectory() && !known.has(folder.name)) {
      problems.push(
        `https://x.com/i/status/${folder.name} has a Snapshot but isn't in the bookmark list. Delete ${join(dir, folder.name)} or add the bookmark back.`
      );
    }
  }
  if (tolerate) problems.forEach(tolerate);
  else if (problems.length) throw new Error(problems.join("\n"));
  return saved;
};
