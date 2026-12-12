import sharp from "sharp";

const HUES = 12;
const FULL_STRENGTH = 12;

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

const toOklab = (red: number, green: number, blue: number) => {
  const [r, g, b] = [toLinear(red / 255), toLinear(green / 255), toLinear(blue / 255)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
};

export const imageTint = async (file: string) => {
  const pixels = await sharp(file).resize(32, 32, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer();
  const hues = Array.from({ length: HUES }, () => ({ a: 0, b: 0, weight: 0 }));
  for (let i = 0; i < pixels.length; i += 3) {
    const { a, b } = toOklab(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
    const chroma = Math.hypot(a, b);
    if (chroma < 0.03) continue;
    const turn = (Math.atan2(b, a) / Math.PI + 1) / 2;
    const hue = hues[Math.floor(turn * HUES) % HUES]!;
    hue.a += a;
    hue.b += b;
    hue.weight += chroma;
  }
  const main = hues.reduce((best, hue) => (hue.weight > best.weight ? hue : best));
  return {
    hue: Math.round(((Math.atan2(main.b, main.a) * 180) / Math.PI + 360) % 360),
    strength: Number(Math.min(1, main.weight / FULL_STRENGTH).toFixed(2)),
  };
};
