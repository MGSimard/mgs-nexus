import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { constants, setPriority } from "node:os";
import { join, parse } from "node:path";
import sharp, { type Sharp } from "sharp";
import { drawLayers, type Estimate, type Layer } from "./depth-layers.ts";

const root = join(import.meta.dirname, "..");
// The model's runtime is several hundred megabytes, so it lives in _inbox/, which git ignores, and not in package.json.
const runtime = join(root, "_inbox", "depth-model");
const library = "@huggingface/transformers";

// The model takes every core it can get and makes the whole computer stall, so it gets a few, after everything else.
// Every run loads its own copy of it, so run this for one project at a time.
const THREADS = 3;
setPriority(constants.priority.PRIORITY_LOW);
sharp.concurrency(THREADS);

const usage = "Usage: pnpm depth <work id> [first-last], such as: pnpm depth lake-hot-pursuit 1-16";

const GROW = 2;

/**
 * Grows near things a little over what is behind them and softens the edge. The picture tears along a depth edge when
 * the page walks into it, and this moves the tear off the object and onto the background, where it doesn't show.
 */
const soften = async (depth: Sharp) => {
  const { data, info } = await depth.resize(512).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const grown = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let nearest = 0;
      for (let row = Math.max(0, y - GROW); row <= Math.min(height - 1, y + GROW); row++)
        for (let column = Math.max(0, x - GROW); column <= Math.min(width - 1, x + GROW); column++)
          nearest = Math.max(nearest, data[(row * width + column) * channels]!);
      grown[y * width + x] = nearest;
    }
  const soft = sharp(grown, { raw: { width, height, channels: 1 } }).blur(1.6);
  return sharp(await soft.png().toBuffer());
};

const loadModel = async (): Promise<Estimate> => {
  if (!existsSync(join(runtime, "node_modules", library)))
    throw new Error(`The depth model isn't installed. Run: npm install --prefix _inbox/depth-model ${library}`);
  const { pipeline, RawImage } = createRequire(join(runtime, "package.json"))(library);
  const estimate = await pipeline("depth-estimation", "onnx-community/depth-anything-v2-small", {
    dtype: "fp32",
    session_options: { intraOpNumThreads: THREADS, interOpNumThreads: 1 },
  });
  return async (picture) => {
    const { data, info } = await picture.resize(1036).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { depth } = await estimate(new RawImage(new Uint8ClampedArray(data), info.width, info.height, 3));
    return soften(sharp(Buffer.from(depth.data), { raw: { width: depth.width, height: depth.height, channels: 1 } }));
  };
};

const [id = "", range] = process.argv.slice(2);
const work = join(root, "src", "content", "work", id);
const page = join(work, "index.md");
if (!/^[a-z0-9-]+$/.test(id) || !existsSync(page)) throw new Error(usage);
const captures = [...readFileSync(page, "utf8").matchAll(/^ {2}- \.\/(.+\.webp)\r?$/gm)].map(([, file]) => file!);
const [first, last] = range?.split("-").map(Number) ?? [1, captures.length];
if (!first || !last) throw new Error(usage);

const depth = join(work, "depth");
const marks = join(depth, "layers.json");
const marked: Record<string, Layer[]> = existsSync(marks) ? JSON.parse(readFileSync(marks, "utf8")) : {};
let model: Promise<Estimate> | undefined;
const estimate: Estimate = async (picture) => (await (model ??= loadModel()))(picture);

mkdirSync(depth, { recursive: true });
for (const capture of captures.slice(first - 1, last)) {
  const { name } = parse(capture);
  const file = join(work, capture);
  const layers = marked[name];
  const map = layers ? await drawLayers(file, layers, estimate) : await estimate(sharp(file));
  // Lossy compression would put ripples along the hard edges of the layers.
  await map.webp(layers ? { lossless: true } : { quality: 90 }).toFile(join(depth, `${name}.webp`));
  console.log(`${id}/${capture} → depth/${name}.webp${layers ? `, ${layers.length} layers` : ""}`);
}
