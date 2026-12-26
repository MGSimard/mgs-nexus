import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { ImageMetadata } from "astro";
import { cacheDir } from "astro:config/server";
import sharp from "sharp";
import { imageFile } from "@/lib/image-file";

// The dev server makes a page again on every visit, and Bookmarks has about fifty pictures.
const made = new Map<string, Promise<{ tiny: string; isOpaque: boolean }>>();

// Each one means decoding a full-size picture, which was half the time of a build. So they're kept with the pictures Astro
// converts, in the folder CI saves between builds.
const kept = new URL("assets/", cacheDir);

const make = async (file: string, width: number): Promise<{ tiny: string; isOpaque: boolean }> => {
  const quality = 50;
  const picture = await readFile(file);
  // Everything the result depends on, so a change to any of it makes a new one.
  const name = createHash("sha256")
    .update(`${sharp.versions.sharp} ${width} ${quality} `)
    .update(picture)
    .digest("hex")
    .slice(0, 32);
  const entry = new URL(`tiny-${name}.json`, kept);
  try {
    return JSON.parse(await readFile(entry, "utf8"));
  } catch {
    // Not made yet, or its file was cut short.
  }
  const bytes = await sharp(picture).resize(width).webp({ quality }).toBuffer();
  const { isOpaque } = await sharp(bytes).stats();
  const copy = { tiny: `data:image/webp;base64,${bytes.toString("base64")}`, isOpaque };
  await mkdir(kept, { recursive: true });
  await writeFile(entry, JSON.stringify(copy));
  return copy;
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
