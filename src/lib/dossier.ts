import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { create, type Font } from "fontkit";
import sharp from "sharp";
import { abilityIcon, type Ability } from "./ability-icons";
import { SITE_TITLE } from "./consts";
import { uiIcon, type UiIcon } from "./ui-icons";

export interface Dossier {
  file: string;
  title: string;
  section: "WORK" | "LOGS";
  detail: string;
  icon: UiIcon;
  abilities: Ability[];
}

const require = createRequire(import.meta.url);
const sharedInputs = createHash("sha256");
const asset = (path: string) => {
  const bytes = readFileSync(path);
  sharedInputs.update(bytes);
  return bytes;
};
const font = (path: string) => {
  const face = create(asset(path));
  if (!("layout" in face)) throw new Error(`Expected a single font in ${path}`);
  return face;
};
const serif = font("src/assets/fonts/GeistSerif/GeistSerif.woff2");
const sans = font(require.resolve("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")).getVariation({
  wght: 650,
});
const mono = font(
  require.resolve("@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2")
).getVariation({
  wght: 500,
});
const mark = asset("public/metadata/icon.svg").toString("utf8");
const grain = sharp(asset("public/assets/grain.webp"))
  .resize(300, 300, { kernel: "nearest" })
  .linear(2)
  .png()
  .toBuffer();

export const dossierCacheKey = ({ file, ...metadata }: Dossier) =>
  sharedInputs.copy().update(JSON.stringify(metadata)).update(readFileSync(file)).digest("hex");

function lettering(face: Font, text: string, size: number, tracking = 0) {
  const run = face.layout(text);
  const scale = size / face.unitsPerEm;
  const spacing = tracking * face.unitsPerEm;
  const width = (run.advanceWidth + spacing * (run.glyphs.length - 1)) * scale;
  const draw = (x: number, baseline: number) => {
    let cursor = 0;
    const paths = run.glyphs.map((glyph, i) => {
      const { xOffset, yOffset, xAdvance } = run.positions[i]!;
      const offset = cursor + xOffset;
      cursor += xAdvance + spacing;
      return `<path transform="translate(${offset} ${yOffset})" d="${glyph.path.toSVG()}"/>`;
    });
    return `<g transform="translate(${x} ${baseline}) scale(${scale} ${-scale})">${paths.join("")}</g>`;
  };
  return { width, draw };
}

const captureWidth = 1035;

function heading(title: string) {
  const words = title.toUpperCase().trim().split(/\s+/);
  const text = words.join(" ");
  const measure = (line: string) => lettering(serif, line, 60, -0.045).width;
  let lines = [text];
  let widest = measure(text);
  if (widest > captureWidth) {
    for (let i = 1; i < words.length; i++) {
      const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      const width = Math.max(...pair.map(measure));
      if (width < widest) {
        lines = pair;
        widest = width;
      }
    }
  }
  const size = Math.min(60, (60 * captureWidth) / widest);
  const height = Math.ceil(lines.length * size);
  const svg = lines.map((line, i) => lettering(serif, line, size, -0.045).draw(36, 36 + size * (i + 0.83))).join("");
  return { height, svg };
}

function rail(card: Dossier, bottom: number) {
  const icon = (svg: string, y: number, color: string) =>
    `<g color="${color}" transform="translate(1108 ${y})">${svg.replace(/width="[^"]+" height="[^"]+"/, 'width="44" height="44"')}</g>`;
  const top = bottom - 24 - card.abilities.length * 61 + 17;
  const abilities = card.abilities.map((name, i) => icon(abilityIcon(name), top + 12 + i * 61, "#d8d8da"));
  return `<rect x="1096" y="36" width="68" height="68" fill="#28282c"/>
    ${icon(mark, 48, "#cd2529")}
    <rect x="1096" y="110" width="68" height="68" fill="#cd2529"/>
    ${icon(uiIcon(card.icon), 122, "#131316")}
    ${abilities.length ? `<path stroke="#606064" d="M1096 ${top}h68"/>` : ""}
    ${abilities.join("")}`;
}

export async function renderDossier(card: Dossier, height: 600 | 630) {
  const title = heading(card.title);
  const top = 36 + title.height + 20;
  const bottom = height - 36;
  const label = lettering(sans, `${SITE_TITLE} / ${card.section}`, 18.6, 0.05);
  const detail = lettering(mono, card.detail.toUpperCase(), 18.24, 0.03);
  const frame = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}" fill="#d8d8da">
    <rect width="1200" height="${height}" fill="#131316"/>
    ${title.svg}
    ${rail(card, bottom)}
    ${label.draw(36, bottom - 4)}
    <g fill="#b3b7b8">${detail.draw(36 + captureWidth - detail.width, bottom - 4)}</g>
  </svg>`);
  const capture = await sharp(card.file)
    .autoOrient()
    .resize(captureWidth, bottom - 42 - top, { fit: "cover", position: "centre" })
    .png()
    .toBuffer();
  const scanlines = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}">
    <defs><pattern id="lines" width="1200" height="3.84" patternUnits="userSpaceOnUse">
      <rect y="2.76" width="1200" height="1.08" opacity=".067"/>
    </pattern></defs><rect width="1200" height="${height}" fill="url(#lines)"/>
  </svg>`);
  return (
    sharp(frame)
      .composite([
        { input: capture, left: 36, top },
        { input: await grain, tile: true, gravity: "northwest", blend: "add" },
        { input: scanlines },
      ])
      // As a PNG the grain made a card 1.3 MB, and WhatsApp shows none over 600 KB. Full color keeps the red edges sharp.
      .jpeg({ quality: 80, mozjpeg: true, chromaSubsampling: "4:4:4" })
      .toBuffer()
  );
}
