import type { Material, PbrMap } from "../../engine/world.ts";
import library from "./pbr/materials.json";
import type { Study } from "./studies.ts";

const urls = import.meta.glob<string>(["./*.png", "./pbr/*/*.png"], { import: "default", query: "?url", eager: true });
const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

export async function studyMaterial(id: Study, size?: [number, number], limit = Infinity): Promise<Material> {
  const spec = library[id],
    folder = "./pbr/" + id + "/";
  const scale = Math.min(1, limit / Math.max(spec.width, spec.height));
  const width = Math.round(spec.width * scale),
    height = Math.round(spec.height * scale);
  const ctx = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
  async function read(path: string) {
    const image = new Image();
    image.src = urls[path]!;
    await image.decode();
    ctx.drawImage(image, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  }
  const mask = "mask" in spec ? spec.mask : undefined;
  const layer = mask === "opacity" ? "cutout" : mask === "wetness" ? "film" : undefined;
  const color = await read(spec.sourceColor ? "./" + id + ".png" : folder + "basecolor.png");
  const normals = await read(folder + "normal.png");
  const orm = await read(folder + "orm.png");
  const coverage = layer ? await read(folder + mask + ".png") : undefined;
  // Half floats, as on the card. All sixteen sets at once would take half a gigabyte otherwise.
  const base = new Float16Array(color.length),
    response = new Float16Array(color.length);
  for (let i = 0; i < color.length; i += 4) {
    for (let k = 0; k < 3; k++) base[i + k] = linear[color[i + k]!]!;
    base[i + 3] = (coverage ?? orm)[i]! / 255;
    const z = Math.max(12, normals[i + 2]! - 128);
    response[i] = (normals[i]! - 128) / z;
    response[i + 1] = (normals[i + 1]! - 128) / z;
    response[i + 2] = orm[i + 1]! / 255;
    response[i + 3] = orm[i + 2]! / 255;
  }
  const pbr: PbrMap = {
    base: { width, height, pixels: base },
    response: { width, height, pixels: response },
    layer,
    size: size ?? [spec.metres, (spec.metres * spec.height) / spec.width],
  };
  return { kind: "plain", color: [0.058, 0.053, 0.05], pbr, anisotropy: id === "brushed-alloy" ? 0.75 : 0 };
}
