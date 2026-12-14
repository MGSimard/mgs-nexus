import { readFile, writeFile } from "node:fs/promises";
import type { AstroIntegration } from "astro";
import { load } from "cheerio";

export const logRedirect = (): AstroIntegration => ({
  name: "log-redirect",
  hooks: {
    "astro:build:done": async ({ dir }) => {
      const $ = load(await readFile(new URL("logs.html", dir), "utf8"));
      const rules = await readFile(new URL("../../public/_redirects", import.meta.url), "utf8");
      const target = $('link[rel="canonical"]').attr("href");
      const path = target && new URL(target).pathname;
      const redirect = path?.startsWith("/logs/") ? `/logs ${path} 302\n` : "";
      await writeFile(new URL("_redirects", dir), rules.trimEnd() + "\n" + redirect);
    },
  },
});
