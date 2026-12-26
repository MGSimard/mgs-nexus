import type { ImageMetadata } from "astro";
import sharp from "sharp";
import { imageFile } from "@/lib/image-file";

// The dev server makes a page again on every visit, and Bookmarks has about fifty pictures.
const made = new Map<string, Promise<{ tiny: string; isOpaque: boolean }>>();

const make = async (file: string, width: number) => {
  const bytes = await sharp(file).resize(width).webp({ quality: 50 }).toBuffer();
  const { isOpaque } = await sharp(bytes).stats();
  return { tiny: `data:image/webp;base64,${bytes.toString("base64")}`, isOpaque };
};

const copyOf = (image: ImageMetadata, width: 12 | 24) => {
  const file = imageFile(image);
  const key = `${width} ${file}`;
  const copy = made.get(key) ?? make(file, width);
  made.set(key, copy);
  return copy;
};

/**
 * A copy of a picture this many pixels wide, to show as blocks until the picture is there. It's about 100 bytes, so it's
 * part of the page. As a file it would cost a request per picture.
 */
export const tinyOf = async (image: ImageMetadata, width: 12 | 24) => (await copyOf(image, width)).tiny;

/**
 * The same for blocks that stay under the picture once it's there. A see-through picture has none, because the blocks
 * would show through it.
 */
export const tinyUnder = async (image: ImageMetadata, width: 12 | 24) => {
  const { tiny, isOpaque } = await copyOf(image, width);
  return isOpaque ? tiny : undefined;
};
