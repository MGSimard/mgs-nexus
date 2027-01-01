import type { SurfaceMap } from "../../engine/world.ts";
import basalt from "./split-basalt.png";
import paving from "./honed-basalt.png";
import alloy from "./brushed-alloy.png";
import salt from "./salt-crust.png";

async function tile(
  url: string,
  metres: number,
  size: number,
  depth: number,
  contrast: number,
  roughness: number
): Promise<SurfaceMap> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const overlap = size / 8,
    width = size + overlap;
  const ctx = new OffscreenCanvas(width, width).getContext("2d")!;
  ctx.drawImage(image, 0, 0, width, width);
  const rgba = ctx.getImageData(0, 0, width, width).data;
  const value = (x: number, y: number) => {
    const i = 4 * (x + width * y);
    return (0.2126 * rgba[i]! + 0.7152 * rgba[i + 1]! + 0.0722 * rgba[i + 2]!) / 255;
  };
  // Blend through the interior of the scan at each wrap. Do this before taking
  // differences or the repeat line will turn into a ridge in grazing light.
  const blend = (a: number, b: number, i: number) => {
    const t = i / overlap;
    return a + (b - a) * t * t * (3 - 2 * t);
  };
  const row = (x: number, y: number) => (x < overlap ? blend(value(x + size, y), value(x, y), x) : value(x, y));
  const field = new Float32Array(size * size);
  let mean = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const v = y < overlap ? blend(row(x, y + size), row(x, y), y) : row(x, y);
      field[x + size * y] = v;
      mean += v;
    }
  mean /= field.length;
  const at = (x: number, y: number) => field[((x + size) % size) + size * ((y + size) % size)]!;
  const pixels = new Float32Array(4 * field.length);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + size * y),
        v = at(x, y) - mean;
      pixels[i] = Math.max(0.35, Math.min(2.8, 1 + contrast * v));
      pixels[i + 1] = depth * (at(x - 1, y) - at(x + 1, y));
      pixels[i + 2] = depth * (at(x, y - 1) - at(x, y + 1));
      pixels[i + 3] = roughness * v;
    }
  return { metres, image: { width: size, height: size, pixels } };
}

export async function coastalTextures() {
  return {
    split: await tile(basalt, 2.5, 1024, 1.55, 4.2, -0.8),
    honed: await tile(paving, 1.5, 768, 0.76, 3.6, -1.3),
    brushed: await tile(alloy, 0.65, 768, 0.52, 4.5, -1.8),
    crust: await tile(salt, 1, 768, 0.55, 5.6, 0.65),
  };
}
