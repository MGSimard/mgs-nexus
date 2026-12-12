import { fileURLToPath } from "node:url";
import { defineCollection } from "astro:content";
import { file, glob, type Loader } from "astro/loaders";
import { z } from "astro/zod";
import { bookmarks as savedBookmarks } from "@/content/intel/bookmarks";
import { abilities } from "@/lib/ability-icons";
import { readBookmarks, SNAPSHOTS, snapshotSchema, type Bookmark } from "@/lib/snapshots";

const work = defineCollection({
  loader: glob({ pattern: "*/index.md", base: "./src/content/work" }),
  schema: ({ image }) =>
    z.strictObject({
      title: z.string().min(1),
      overview: z.string().min(1),
      abilities: z.array(z.enum(abilities)),
      wip: z.boolean(),
      link: z.url().nullable(),
      source: z.url().nullable(),
      thumbnail: image(),
      gallery: z.array(image()),
    }),
});

const snapshots: Loader = {
  name: "bookmarks",
  load: async ({ config, logger, parseData, refreshContextData, store, watcher }) => {
    const list = (refreshContextData?.bookmarks as readonly Bookmark[] | undefined) ?? savedBookmarks;
    const dir = fileURLToPath(new URL(SNAPSHOTS, config.root));
    const saved = await readBookmarks(dir, list, watcher && ((problem) => logger.warn(problem)));
    store.clear();
    for (const { id, url, snapshot } of saved) {
      const filePath = `${SNAPSHOTS}/${id}/snapshot.json`;
      store.set({ id: url, data: await parseData({ id: url, data: snapshot, filePath }), filePath });
    }
  },
};

const bookmarks = defineCollection({ loader: snapshots, schema: ({ image }) => snapshotSchema(image()) });

const namedLinks = z.array(z.strictObject({ label: z.string().min(1), url: z.url() }));

const references = defineCollection({
  loader: file("./src/content/intel/references.json"),
  schema: ({ image }) =>
    z.strictObject({
      id: z.string().min(1),
      name: z.string().min(1),
      links: namedLinks,
      sections: z
        .array(
          z.strictObject({
            title: z.string().min(1),
            links: namedLinks,
            images: z.array(z.strictObject({ src: image(), alt: z.string().min(1) })).min(1),
          })
        )
        .min(1),
    }),
});

export const collections = { work, references, bookmarks };
