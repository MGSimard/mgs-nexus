import type { Material } from "../../engine/world.ts";

function random(i: number) {
  const n = Math.imul(i ^ 0x517cc1b7, 0x45d9f3b);
  return (Math.imul(n ^ (n >>> 16), 0x45d9f3b) >>> 0) / 4294967296 - 0.5;
}

export async function brush(material: Material, length: number, slope: number, roughness: number): Promise<Material> {
  const map = material.pbr!;
  const { width, height } = map.base;
  const pixels = map.response.pixels.slice();
  for (let y = 0; y < height; y++) {
    if (y % 128 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const groove = random(y);
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      const u = x / length,
        row = y * 127 + Math.floor(u);
      const mark = 0.48 * groove + random(row) * (1 - (u % 1)) + random(row + 1) * (u % 1);
      pixels[i + 1] = pixels[i + 1]! + slope * mark;
      pixels[i + 2] = Math.min(1, Math.max(0.12, pixels[i + 2]! + roughness * mark + 0.034));
    }
  }
  return { ...material, pbr: { ...map, response: { ...map.response, pixels } } };
}
