import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { abilities } from "@/lib/ability-icons";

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

export const collections = { work };
