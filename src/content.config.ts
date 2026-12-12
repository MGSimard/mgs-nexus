import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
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

export const collections = { work, references };
