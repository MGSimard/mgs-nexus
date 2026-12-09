import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import sharp from "sharp";

const root = join(import.meta.dirname, "..", "docs", "references");
const images = /\.(png|jpe?g|gif|webp|avif|tiff?)$/i;
const sheetsDir = "_sheets";
const cols = 3;
const rows = 3;
const cellW = 800;
const cellH = 450;
const gap = 8;
const background = "#131316";
const accent = "#cd2529";

const pad = (n: number) => String(n).padStart(2, "0");

type Frame = { file: string; name: string; id: string; crop?: { top: number; height: number; width: number } };

const label = (text: string) => {
  const w = 24 + text.length * 22;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="52"><rect width="${w}" height="52" fill="${accent}"/><text x="${w / 2}" y="37" text-anchor="middle" font-family="Consolas, monospace" font-size="34" font-weight="700" fill="${background}">${text}</text></svg>`
  );
};

const cell = async ({ file, id, crop }: Frame) => {
  const image = sharp(file);
  if (crop) image.extract({ left: 0, top: crop.top, width: crop.width, height: crop.height });
  const fitted = await sharp(await image.toBuffer())
    .resize(cellW, cellH, { fit: "contain", background })
    .composite([{ input: label(id), top: 0, left: 0 }])
    .png()
    .toBuffer();
  return fitted;
};

const framesOf = async (dir: string, name: string, n: number): Promise<Frame[]> => {
  const file = join(dir, name);
  const { width = 0, height = 0 } = await sharp(file).metadata();
  const slice = Math.round((width * cellH) / cellW);
  if (height <= slice * 1.5) return [{ file, name, id: pad(n) }];
  const count = Math.ceil(height / slice);
  return Array.from({ length: count }, (_, k) => {
    const top = Math.min(k * slice, height - slice);
    return {
      file,
      name: `${name} (y ${top}–${top + slice})`,
      id: `${pad(n)}${String.fromCharCode(97 + k)}`,
      crop: { top, height: slice, width },
    };
  });
};

const buildFolder = async (dir: string, files: string[]) => {
  const out = join(dir, sheetsDir);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  const perSheet = cols * rows;
  const index: string[] = [];
  const frames = (await Promise.all(files.map((name, i) => framesOf(dir, name, i + 1)))).flat();
  for (let s = 0; s * perSheet < frames.length; s++) {
    const chunk = frames.slice(s * perSheet, (s + 1) * perSheet);
    const usedRows = Math.ceil(chunk.length / cols);
    const width = cols * cellW + (cols + 1) * gap;
    const height = usedRows * cellH + (usedRows + 1) * gap;
    const tiles = await Promise.all(
      chunk.map(async (frame, i) => {
        index.push(`${frame.id}  sheet-${pad(s + 1)}  ${frame.name}`);
        return {
          input: await cell(frame),
          left: gap + (i % cols) * (cellW + gap),
          top: gap + Math.floor(i / cols) * (cellH + gap),
        };
      })
    );
    await sharp({ create: { width, height, channels: 3, background } })
      .composite(tiles)
      .jpeg({ quality: 82 })
      .toFile(join(out, `sheet-${pad(s + 1)}.jpg`));
  }
  index.sort();
  writeFileSync(join(out, "index.txt"), `${index.join("\n")}\n`);
  return Math.ceil(frames.length / perSheet);
};

const walk = async (dir: string): Promise<void> => {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile() && images.test(extname(e.name)))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  if (files.length) {
    const sheets = await buildFolder(dir, files);
    console.log(`${relative(root, dir) || "."}: ${files.length} images → ${sheets} sheets`);
  }
  for (const e of entries) {
    if (e.isDirectory() && e.name !== sheetsDir) await walk(join(dir, e.name));
  }
};

if (import.meta.main) {
  await walk(root);
}
