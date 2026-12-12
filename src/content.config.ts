import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineCollection } from "astro:content";
import { file, glob, type Loader } from "astro/loaders";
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

const namedLinks = z.array(z.strictObject({ label: z.string().min(1), url: z.url() }));

const hex = z.string().regex(/^#[0-9a-f]{6}$/);

const references = defineCollection({
  loader: file("./src/content/intel/references.json"),
  schema: ({ image }) =>
    z.strictObject({
      id: z.string().min(1),
      name: z.string().min(1),
      ground: hex,
      ink: hex,
      links: namedLinks,
      sections: z
        .array(
          z.strictObject({
            title: z.string().min(1),
            links: namedLinks,
            images: z
              .array(
                z.strictObject({ src: image(), alt: z.string().min(1), cover: z.number().int().positive().optional() })
              )
              .min(1),
          })
        )
        .min(1)
        .refine((sections) => sections.some(({ images }) => images.some(({ cover }) => cover)), {
          error: "Number at least one image with `cover` for INT3",
        }),
    }),
});

export const collections = { work, references, bookmarks };
