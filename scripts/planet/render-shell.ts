import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { resolveShader } from "@vgpu/wgsl/runtime";
import { prepareShader } from "@vgpu/wgsl/prepare";
import { effect, init, target } from "vgpu/node";

const preview = process.argv.includes("--preview");
const OUTPUT_SIZE = preview ? 640 : 2048;
const SUPERSAMPLE = preview ? 1 : 2;

const params = {
  light: [-0.8, -0.45, 0.5],
  seed: 3,
  removal: 0.1,
  plateScale: 1.0,
  gap: 0.025,
  thickness: 0.3,
  stripes: 22,
  stripeWidth: 0.07,
  tiltX: -0.18,
  tiltZ: -0.62,
  grain: 0.03,
  lift: 0.02,
};

const output = fileURLToPath(new URL("../../public/assets/planet-shell.webp", import.meta.url));
const entry = fileURLToPath(new URL("./shell.wgsl", import.meta.url));
const prepared = prepareShader(await resolveShader({ entry }), entry);

const size = OUTPUT_SIZE * SUPERSAMPLE;
const gpu = await init();
const colorTarget = target(gpu, { size: [size, size] });
const shell = effect(gpu, prepared, { set: { params: { ...params, size } } });
shell.draw(colorTarget);
const pixels = await colorTarget.color.read({ mipLevel: 0, region: "all" });
gpu.dispose();

await sharp(Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength), {
  raw: { width: size, height: size, channels: 4 },
})
  .resize(OUTPUT_SIZE, OUTPUT_SIZE, { kernel: "lanczos3" })
  .webp({ quality: 85, alphaQuality: 90 })
  .toFile(output);

console.log(output);
