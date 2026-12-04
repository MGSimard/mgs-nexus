import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const badge = z.enum(["wip", "remake"]);

const work = defineCollection({
  loader: glob({ pattern: "*/index.md", base: "./src/content/work" }),
  schema: ({ image }) =>
    z.strictObject({
      title: z.string().min(1),
      overview: z.string().min(1),
      abilities: z.array(z.string().min(1)),
      badges: z.array(badge).refine((b) => new Set(b).size === b.length, "A badge can only appear once."),
      link: z.url().nullable(),
      source: z.url().nullable(),
      thumbnail: image(),
      gallery: z.array(image()),
    }),
});

export const collections = { work };
