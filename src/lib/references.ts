import type { ImageMetadata } from "astro";
import { references as saved } from "@/content/intel/references";
import { intelPages } from "@/lib/intel";

const files = import.meta.glob<ImageMetadata>("/src/content/intel/references/*/*.webp", {
  eager: true,
  import: "default",
});

const imageAt = (path: string) => {
  const image = files[path.replace("./", "/src/content/intel/")];
  if (!image) throw new Error(`references.ts lists an image that doesn't exist: ${path}`);
  return image;
};

export const references = saved.map((reference) => {
  if (!reference.sections.some(({ images }) => images.some(({ cover }) => cover))) {
    throw new Error(`${reference.name} in references.ts needs at least one image with \`cover\` for References`);
  }
  return {
    ...reference,
    sections: reference.sections.map((section) => ({
      ...section,
      images: section.images.map((image) => ({ ...image, src: imageAt(image.src) })),
    })),
  };
});

export type Reference = (typeof references)[number];

export const referenceHref = (id: string) => `${intelPages.references.href}/${id}`;
