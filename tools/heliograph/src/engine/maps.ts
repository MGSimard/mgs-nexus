import type { ImageMap } from "./world.ts";

export function imageMap(
  width: number,
  height: number,
  at: (u: number, v: number) => [number, number, number, number]
): ImageMap {
  const pixels = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) pixels.set(at((x + 0.5) / width, (y + 0.5) / height), (y * width + x) * 4);
  return { width, height, pixels };
}

/** Radiance RGBE, including planar run-length encoded scanlines. Row zero is the north pole. */
export function radiance(data: Uint8Array): ImageMap {
  let at = 0;
  const line = () => {
    const end = data.indexOf(10, at);
    if (end < 0) throw new Error("Incomplete Radiance header.");
    const value = new TextDecoder().decode(data.subarray(at, end)).trim();
    at = end + 1;
    return value;
  };
  if (!/^#\?(RADIANCE|RGBE)$/.test(line())) throw new Error("Expected a Radiance HDR file.");
  for (let field = line(); field; field = line()) {
    if (field.startsWith("FORMAT=") && field !== "FORMAT=32-bit_rle_rgbe") throw new Error("Expected RGBE data.");
  }
  const dimensions = /^([+-])Y\s+(\d+)\s+([+-])X\s+(\d+)$/.exec(line());
  if (!dimensions) throw new Error("Expected Y rows followed by X columns.");
  const height = Number(dimensions[2]),
    width = Number(dimensions[4]);
  if (!width || !height || width * height > 16777216) throw new Error("Use a panorama up to 16 megapixels.");
  const pixels = new Float32Array(width * height * 4),
    row = new Uint8Array(width * 4);
  const byte = () => {
    if (at >= data.length) throw new Error("Incomplete HDR scanline.");
    return data[at++]!;
  };
  for (let y = 0; y < height; y++) {
    if (width >= 8 && width <= 32767 && data[at] === 2 && data[at + 1] === 2 && data[at + 2]! < 128) {
      at += 2;
      if (byte() * 256 + byte() !== width) throw new Error("HDR scanline width changed.");
      for (let k = 0; k < 4; k++)
        for (let x = 0; x < width;) {
          const tag = byte(),
            count = tag > 128 ? tag - 128 : tag;
          if (!count || x + count > width) throw new Error("Bad HDR run length.");
          const repeated = tag > 128 ? byte() : -1;
          for (let i = 0; i < count; i++) row[4 * x++ + k] = repeated < 0 ? byte() : repeated;
        }
    } else {
      for (let i = 0; i < row.length; i++) row[i] = byte();
    }
    for (let x = 0; x < width; x++) {
      const i = x * 4,
        e = row[i + 3]!,
        scale = e ? 2 ** (e - 136) : 0;
      const j =
        ((dimensions[1] === "-" ? y : height - 1 - y) * width + (dimensions[3] === "+" ? x : width - 1 - x)) * 4;
      // The card keeps half floats. Anything brighter would turn into infinity.
      for (let k = 0; k < 3; k++) pixels[j + k] = Math.min(65504, row[i + k]! * scale);
      pixels[j + 3] = 1;
    }
  }
  return { width, height, pixels };
}

const signatures = new WeakMap<Float32Array | Float16Array, number>();
export function mapSignature(_key: string, value: unknown) {
  if (!(value instanceof Float32Array || value instanceof Float16Array)) return value;
  let hash = signatures.get(value);
  if (hash === undefined) {
    hash = 2166136261;
    for (const n of new Uint32Array(value.buffer, value.byteOffset, value.byteLength / 4))
      hash = Math.imul(hash ^ n, 16777619);
    signatures.set(value, hash);
  }
  return hash;
}

/** Every card takes a texture this wide. */
const ROW = 8192;
/** One texture for every image in a scene, packed in rows. */
export function atlas() {
  const spots = new Map<ImageMap, [left: number, top: number]>();
  let width = 1,
    top = 0,
    left = 0,
    tall = 0;
  /** Its size, and its corner as one number that texel() in scene.wgsl takes apart. */
  function register(image?: ImageMap) {
    if (!image) return [0, 0, 0];
    if (!spots.has(image)) {
      if (
        !Number.isInteger(image.width) ||
        !Number.isInteger(image.height) ||
        image.width < 1 ||
        image.height < 1 ||
        image.pixels.length !== image.width * image.height * 4
      )
        throw new Error("Expected four floats per image pixel.");
      if (left + image.width > ROW) {
        top += tall;
        left = tall = 0;
      }
      spots.set(image, [left, top]);
      width = Math.max(width, left + image.width);
      tall = Math.max(tall, image.height);
      left = Math.ceil((left + image.width) / 64) * 64;
    }
    const [x, y] = spots.get(image)!;
    return [image.width, image.height, (x / 64) * 16384 + y];
  }
  return {
    register,
    spots,
    get width() {
      return width;
    },
    get height() {
      return Math.max(1, top + tall);
    },
    /** The same images in the same places, so two scenes can share one texture. */
    matches: (other: Map<ImageMap, [number, number]>) =>
      other.size === spots.size &&
      [...spots].every(([image, [x, y]]) => {
        const o = other.get(image);
        return o?.[0] === x && o[1] === y;
      }),
  };
}
