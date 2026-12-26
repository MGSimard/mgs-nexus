import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "astro/zod";
import sharp from "sharp";

export const BOOKMARKS = "src/content/intel/bookmarks.ts";
export const SNAPSHOTS = "src/content/intel/bookmarks";

export type Bookmark = { url: string };

const contentSchema = <Image extends z.ZodType>(image: Image) =>
  z.strictObject({
    name: z.string().min(1),
    handle: z.string().min(1),
    avatar: image,
    text: z.string(),
    date: z.iso.datetime(),
    images: z.array(
      z.strictObject({
        src: image,
        alt: z.string().min(1).optional(),
        video: z.literal(true).optional(),
      })
    ),
  });

export const snapshotSchema = <Image extends z.ZodType>(image: Image) =>
  contentSchema(image).extend({ quote: contentSchema(image).extend({ url: z.url() }).optional() });

const storedSchema = snapshotSchema(z.string());
export type Snapshot = z.infer<typeof storedSchema>;

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const postId = (url: string) => {
  const id = /^https:\/\/(?:x|twitter)\.com\/\w+\/status\/(\d+)/.exec(url)?.[1];
  if (!id) throw new Error(`${url} isn't the URL of a post on X.`);
  return id;
};

const readSnapshot = async (folder: string) => {
  if (!existsSync(join(folder, "snapshot.json"))) {
    throw new Error("it has no Snapshot. Ask an agent to bookmark it, which runs the animus-bookmark skill.");
  }
  const snapshot = storedSchema.parse(JSON.parse(await readFile(join(folder, "snapshot.json"), "utf8")));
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
