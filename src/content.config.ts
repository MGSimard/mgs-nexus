import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineCollection } from "astro:content";
import { glob, type Loader } from "astro/loaders";
import { z } from "astro/zod";
import { abilities } from "@/lib/ability-icons";
import { readBookmarks, SNAPSHOTS, snapshotSchema, type Bookmark } from "@/lib/snapshots";
import { imageTint } from "@/lib/tint";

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
    const list =
      (refreshContextData?.bookmarks as readonly Bookmark[] | undefined) ??
      (await import("@/content/intel/bookmarks")).bookmarks;
    const dir = fileURLToPath(new URL(SNAPSHOTS, config.root));
    const saved = await readBookmarks(dir, list, watcher && ((problem) => logger.warn(problem)));
    store.clear();
    for (const { id, url, snapshot } of saved) {
      const filePath = `${SNAPSHOTS}/${id}/snapshot.json`;
      const image = snapshot.images[0] ?? snapshot.quote?.images[0];
      const tint = image ? await imageTint(join(dir, id, image.src)) : { hue: 0, strength: 0 };
      store.set({ id: url, data: await parseData({ id: url, data: { ...snapshot, tint }, filePath }), filePath });
    }
  },
};

const bookmarks = defineCollection({
  loader: snapshots,
  schema: ({ image }) =>
    snapshotSchema(image()).extend({
      tint: z.strictObject({ hue: z.number().min(0).max(360), strength: z.number().min(0).max(1) }),
    }),
});

const logDate = z.union([z.date(), z.iso.date(), z.iso.datetime({ offset: true })]).pipe(z.coerce.date());

const logs = defineCollection({
  loader: glob({
    base: "./src/content/logs",
    pattern: import.meta.env.DEV ? ["*/index.md", "fixtures/lorem-*.md"] : "*/index.md",
    generateId: ({ entry }) => entry.replace(/^fixtures\/lorem-/, "lorem-").replace(/(\/index)?\.md$/, ""),
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string().trim().min(1),
      description: z.string().trim().min(1),
      published: logDate,
      updated: logDate.optional(),
      hero: image().optional(),
      draft: z.boolean().default(false),
    }),
});

export const collections = { work, bookmarks, logs };
