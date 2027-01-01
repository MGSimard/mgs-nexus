import { imageMap } from "../../engine/maps.ts";
import type { ImageMap } from "../../engine/world.ts";

let sky: ImageMap | undefined;
export function usePanorama(image?: ImageMap) {
  sky = image;
}
export function studioSky() {
  return (sky ??= imageMap(512, 256, (u, v) => {
    const window = (x: number, y: number, w: number, h: number) =>
      Math.max(0, Math.min(1, 80 * Math.min(w - Math.abs(u - x), h - Math.abs(v - y))));
    const warm = 7 * window(0.31, 0.29, 0.084, 0.08);
    const cool = 10 * window(0.62, 0.36, 0.026, 0.13) + 3 * window(0.87, 0.21, 0.07, 0.04);
    const fill = 0.035 + 0.13 * (1 - v) + 0.28 * Math.exp(-(((v - 0.49) / 0.055) ** 2));
    return [fill + warm + 0.63 * cool, fill + 0.79 * warm + 0.82 * cool, fill + 0.56 * warm + cool, 1];
  }));
}

export const milling = imageMap(256, 256, (u, v) => {
  const x = 0.08 * Math.cos(12 * Math.PI * u);
  const z = 0.31 * Math.cos(64 * Math.PI * v + 0.42 * Math.sin(6 * Math.PI * u));
  const k = 0.5 / Math.hypot(x, z, 1);
  return [0.5 + x * k, 0.5 + z * k, 0.5 + k, 1];
});

export const scaleMarks = imageMap(512, 512, (u, v) => {
  const x = (u - 0.5) * 1.04,
    z = (0.5 - v) * 1.04;
  const step = (13 * Math.PI) / 180,
    i = Math.round(Math.atan2(x, z) / step),
    a = i * step;
  const across = Math.abs(x * Math.cos(a) - z * Math.sin(a));
  const along = Math.abs(x * Math.sin(a) + z * Math.cos(a) - 0.456);
  const d = Math.max(across - 0.006, along - (i % 3 ? 0.0175 : 0.0425));
  const alpha = Math.abs(i) > 6 ? 0 : Math.max(0, Math.min(1, 0.5 - d * 490));
  return i ? [0.78, 0.76, 0.69, alpha] : [0.63, 0.055, 0.021, alpha];
});
