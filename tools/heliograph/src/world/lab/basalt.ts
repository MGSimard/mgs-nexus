import type { Material, PbrMap } from "../../engine/world.ts";

function grain(x: number, y: number) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ 1427;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) / 2147483648;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y);
  const u = smooth(x - i),
    v = smooth(y - j);
  const a = grain(i, j) * (1 - u) + grain(i + 1, j) * u;
  const b = grain(i, j + 1) * (1 - u) + grain(i + 1, j + 1) * u;
  return a + (b - a) * v;
}

export async function basalt(input?: PbrMap | "natural"): Promise<Material> {
  const source = input === "natural" ? undefined : input;
  const width = source?.base.width ?? 1024,
    height = source?.base.height ?? 1024;
  const base = new Float16Array(width * height * 4);
  const response = new Float16Array(base.length);
  const relief = new Float32Array(width * height);
  const color = source?.base.pixels,
    finish = source?.response.pixels;
  for (let y = 0; y < height; y++) {
    if (y % 64 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
    for (let x = 0; x < width; x++) {
      const p = x + y * width,
        i = 4 * p;
      const grit = grain(x, y);
      const chips = noise(x / 5, y / 7) + 0.45 * noise(x / 2, y / 3);
      if (input === "natural") {
        const u = x + 12 * noise(x / 43, y / 38) + 3 * chips;
        const v = y + 15 * noise(y / 51, -x / 42) + 2 * grit;
        const face = noise((u + 0.6 * v) / 108, (v - 0.6 * u) / 96);
        const facets = noise(u / 23, v / 26) + 0.34 * chips;
        const band = y < 243 ? 0 : y < 550 ? 1 : y < 820 ? 2 : 3;
        const centre = band === 0 ? 121 : band === 1 ? 365 : band === 2 ? 720 : 916;
        const tilt = band === 0 ? 0.14 : band === 1 ? -0.12 : band === 2 ? 0.065 : -0.08;
        const seam =
          y - centre + tilt * (x - width / 2) + 19 * noise(x / 140, band) + 4 * noise(x / 28, band) + 1.6 * chips;
        const reach = Math.min(1, Math.max(0, 0.52 + noise(x / 135, band + 19)));
        const crack = Math.max(0, 1 - Math.abs(seam) / (1 + 4 * reach)) * reach;
        const rim = Math.max(0, 1 - Math.abs(seam) / 19) * reach;
        const pit = Math.max(0, -chips - 0.91) * 1.5;
        const fleck = Math.max(0, chips + 0.32 * grit - 1.09);
        const weather = Math.max(0, noise(v / 117, u / 108) + 0.35 * facets + 0.17 * grit - 0.43);
        const tone = 0.058 + 0.009 * face + 0.009 * facets + 0.018 * grit + 0.014 * chips;
        const shade = tone * (1 - 0.74 * crack - 0.21 * rim - 0.43 * pit) + 0.24 * fleck;
        relief[p] =
          9 * face +
          4 * facets +
          1.05 * grit +
          0.9 * chips -
          10 * crack -
          5 * rim -
          4 * pit +
          5 * Math.tanh(seam / 3) * rim;
        base[i] = shade * 0.92 + 0.036 * weather;
        base[i + 1] = shade + 0.019 * weather;
        base[i + 2] = shade * 1.07 + 0.008 * weather;
        base[i + 3] = 1 - 0.48 * crack - 0.32 * pit;
        response[i + 2] = Math.min(1, 0.77 + 0.1 * weather + 0.14 * pit + 0.1 * crack - 0.26 * fleck);
        continue;
      }
      const u = x + 0.23 * y + 19 * noise(x / 117, y / 155) + 4 * noise(x / 17, y / 27) + chips;
      const v = y + 0.68 * x + 12 * noise(x / 66, y / 54) + 3 * chips;
      const face = noise(u / 85, v / 270);
      const split = noise(u / 23, v / 180) + 0.32 * face;
      const flake = noise(u / 8, v / 62);
      const lip = Math.tanh(14 * (split + 0.18 * flake));
      const fissure = Math.max(0, 1 - Math.abs(split + 0.18 * flake) * 12);
      const joint = Math.max(0, 1 - Math.abs(noise(u / 220, v / 89)) * 46);
      const crack = Math.max(fissure, joint);
      const fleck = Math.max(0, chips + 0.22 * grit - 0.96);
      const detail = 1.4 * flake + 0.65 * chips + 0.48 * grit - 3.8 * crack;
      relief[p] = detail + (source ? 0.9 * lip : 6 * face + 3.5 * lip + 2 * split);
      const shade = 1 + 0.13 * chips + 0.12 * grit + 0.09 * flake - 0.46 * crack;
      const rock = 0.043 + 0.018 * face + 0.006 * lip;
      base[i] = (color?.[i] ?? rock * 0.94) * shade + 0.21 * fleck;
      base[i + 1] = (color?.[i + 1] ?? rock) * shade + 0.17 * fleck;
      base[i + 2] = (color?.[i + 2] ?? rock * 1.09) * shade + 0.11 * fleck;
      base[i + 3] = (color?.[i + 3] ?? 1) * (1 - 0.48 * crack);
      response[i + 2] = Math.min(1, (finish?.[i + 2] ?? 0.75 - 0.09 * face) + 0.16 * crack - 0.23 * fleck - 0.06 * lip);
    }
  }
  // Heights are millimetres across a 2.5 m sample. Image rows point down, tangent Y points up.
  const scale = width / 5000;
  for (let p = 0; p < relief.length; p++) {
    const i = p * 4,
      x = p % width;
    const left = x ? p - 1 : p,
      right = x < width - 1 ? p + 1 : p;
    const above = p >= width ? p - width : p,
      below = p + width < relief.length ? p + width : p;
    response[i] = (finish?.[i] ?? 0) + (relief[left]! - relief[right]!) * scale;
    response[i + 1] = (finish?.[i + 1] ?? 0) + (relief[below]! - relief[above]!) * scale;
  }
  return {
    kind: "plain",
    color: [0.058, 0.053, 0.05],
    pbr: {
      base: { width, height, pixels: base },
      response: { width, height, pixels: response },
      size: [2.5, 2.5],
    },
  };
}
