import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "astro/zod";
import sharp from "sharp";
import { toWebp } from "../../scripts/webp.ts";

export const SNAPSHOTS = "src/content/intel/bookmarks";

export type Bookmark = { url: string };

export const snapshotSchema = <Image extends z.ZodType>(image: Image) =>
  z.strictObject({
    name: z.string().min(1),
    handle: z.string().min(1),
    avatar: image,
    text: z.string(),
    date: z.iso.datetime(),
    images: z.array(z.strictObject({ src: image, alt: z.string().min(1).optional() })),
  });

const storedSchema = snapshotSchema(z.string());
type Snapshot = z.infer<typeof storedSchema>;

const postSchema = z.object({
  text: z.string(),
  created_at: z.iso.datetime(),
  user: z.object({ name: z.string(), screen_name: z.string(), profile_image_url_https: z.url() }),
  entities: z.object({ media: z.array(z.object({ url: z.string() })).default([]) }),
  mediaDetails: z
    .array(z.object({ type: z.string(), media_url_https: z.url(), ext_alt_text: z.string().nullish() }))
    .default([]),
  quoted_tweet: z.unknown().optional(),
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

const refuseUnsupported = ({ mediaDetails, quoted_tweet, note_tweet }: Post) => {
  if (mediaDetails.some(({ type }) => type !== "photo")) throw new Error("posts with videos can't be saved yet.");
  if (quoted_tweet) throw new Error("posts that quote another post can't be saved yet.");
  if (note_tweet) throw new Error("posts that X cuts short can't be saved yet.");
};

const readableText = ({ text, entities }: Post) => {
  const mediaLink = entities.media[0]?.url;
  const own = mediaLink && text.endsWith(mediaLink) ? text.slice(0, -mediaLink.length) : text;
  return own.trim().replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
};

const save = async (folder: string, id: string) => {
  const post = await fetchPost(id);
  refuseUnsupported(post);
  const { user, created_at, mediaDetails } = post;
  const avatar = await fetchImage(user.profile_image_url_https.replace(/_normal(?=\.\w+$)/, "_400x400"));
  const images = await Promise.all(mediaDetails.map((media) => fetchImage(`${media.media_url_https}?name=orig`)));
  const snapshot: Snapshot = {
    name: user.name,
    handle: user.screen_name,
    avatar: "./avatar.webp",
    text: readableText(post),
    date: created_at,
    images: mediaDetails.map(({ ext_alt_text }, i) => ({
      src: `./${i + 1}.webp`,
      ...(ext_alt_text && { alt: ext_alt_text }),
    })),
  };
  await rm(folder, { recursive: true, force: true });
  try {
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, "avatar.webp"), avatar);
    await Promise.all(images.map((image, i) => writeFile(join(folder, `${i + 1}.webp`), image)));
    await writeFile(join(folder, "snapshot.json"), `${JSON.stringify(snapshot, null, 2)}\n`);
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
};

export const saveMissing = async (dir: string, bookmarks: readonly Bookmark[]): Promise<string[]> => {
  const problems: string[] = [];
  for (const { url } of bookmarks) {
    try {
      const id = postId(url);
      const folder = join(dir, id);
      if (!existsSync(join(folder, "snapshot.json"))) await save(folder, id);
    } catch (error) {
      problems.push(`${url} wasn't saved: ${reason(error)}`);
    }
  }
  return problems;
};

const readSnapshot = async (folder: string) => {
  const file = join(folder, "snapshot.json");
  if (!existsSync(file)) throw new Error("it has no Snapshot. The dev server saves missing ones.");
  const snapshot = storedSchema.parse(JSON.parse(await readFile(file, "utf8")));
  for (const src of [snapshot.avatar, ...snapshot.images.map((image) => image.src)]) {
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
  for (const { url } of bookmarks) {
    try {
      const id = postId(url);
      known.add(id);
      saved.push({ id, url, snapshot: await readSnapshot(join(dir, id)) });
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
