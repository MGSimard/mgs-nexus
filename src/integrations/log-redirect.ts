import { readFile, writeFile } from "node:fs/promises";
import type { AstroIntegration } from "astro";
import { elements, parseHtml } from "../lib/html.ts";

export const logRedirect = (): AstroIntegration => ({
  name: "log-redirect",
  hooks: {
    "astro:build:done": async ({ dir }) => {
      const page = parseHtml(await readFile(new URL("logs.html", dir), "utf8"));
      const rules = await readFile(new URL("../../public/_redirects", import.meta.url), "utf8");
      const target = elements(page).find(({ properties }) => properties.rel?.includes("canonical"))?.properties.href;
      const path = target && new URL(target).pathname;
      // A temporary redirect, because it points somewhere new each time a Log is published.
      const redirect = path?.startsWith("/logs/") ? `/logs ${path} 302\n` : "";
      await writeFile(new URL("_redirects", dir), rules.trimEnd() + "\n" + redirect);
    },
  },
});
