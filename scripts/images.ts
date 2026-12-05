import { mkdirSync, readdirSync, statSync } from "node:fs";
import { extname, join, parse } from "node:path";
import sharp from "sharp";

const inbox = join(import.meta.dirname, "..", "_inbox");
const out = join(inbox, "out");
const inputs = /\.(png|jpe?g|gif|webp|tiff?|avif)$/i;

const outputName = (file: string) =>
  `${parse(file)
    .name.normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "-")
    .replace(/^-|-$/g, "")}.webp`;

const mtime = (p: string) => {
  try {
    return statSync(p).mtimeMs;
  } catch {
    return -1;
  }
};

if (import.meta.main) {
  mkdirSync(out, { recursive: true });
  const files = readdirSync(inbox, { withFileTypes: true })
    .filter((d) => d.isFile() && inputs.test(extname(d.name)))
    .map((d) => d.name);
  let made = 0;
  for (const file of files) {
    const src = join(inbox, file);
    const dest = join(out, outputName(file));
    if (mtime(dest) > mtime(src)) continue;
    await sharp(src, { animated: true })
      .resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90, effort: 6 })
      .toFile(dest);
    made++;
    console.log(`${file} → out/${outputName(file)}`);
  }
  console.log(`${made} converted, ${files.length - made} already up to date.`);
}
