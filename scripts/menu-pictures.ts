import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

// The page each Menu tile opens. The addresses come from SECTIONS in src/components/SiteNav.astro.
const pages = { work: "/work/web", stack: "/stack", intel: "/intel/resources", logs: "/logs" };
const site = process.argv[2] ?? "http://localhost:4321";
const out = join(import.meta.dirname, "..", "src", "assets", "menu");

const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { channel: "chrome" });
const shots = await Promise.all(
  Object.entries(pages).map(async ([name, path]) => {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.goto(new URL(path, site).href, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: "astro-dev-toolbar { display: none } html { scrollbar-width: none }" });
    await page.waitForTimeout(500);
    return { name, path, shot: await page.screenshot() };
  })
);
await browser.close();

// Saved only once every page is photographed, because each new picture makes the dev server reload the pages.
mkdirSync(out, { recursive: true });
for (const { name, path, shot } of shots) {
  await sharp(shot)
    .resize(1200)
    .webp({ quality: 82 })
    .toFile(join(out, `${name}.webp`));
  console.log(`${path} → src/assets/menu/${name}.webp`);
}
