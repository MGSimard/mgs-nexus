import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";
import { refreshBookmarks } from "./src/integrations/refresh-bookmarks.ts";
import { logRedirect } from "./src/integrations/log-redirect.ts";
import { intelPages } from "./src/lib/intel.ts";
import { workLinks, workSubset } from "./src/lib/work-markdown.ts";
import unicodeRanges from "./src/assets/fonts/unicode-ranges.json" with { type: "json" };

const splitFont = (name: string, cssVariable: string, family: keyof typeof unicodeRanges, weight: string) => {
  const variant = (part: "core" | "extended") => ({
    src: [`./src/assets/fonts/${family}/${family}-${part}.woff2`] as [string],
    unicodeRange: [unicodeRanges[family][part]] as [string],
    weight,
    style: "normal" as const,
    display: "swap" as const,
  });
  const variants: [ReturnType<typeof variant>, ReturnType<typeof variant>] = [variant("core"), variant("extended")];
  return {
    provider: fontProviders.local(),
    name,
    cssVariable,
    options: { variants },
  };
};

export default defineConfig({
  site: "https://mgsimard.dev",
  trailingSlash: "never",
  // Most of a build is spent on social cards waiting for Sharp, which works on four at a time. CI also has four cores.
  build: { format: "file", concurrency: 4 },
  redirects: { "/work": "/work/web", "/intel": intelPages.resources.href },
  markdown: {
    processor: satteri({ mdastPlugins: [workSubset], hastPlugins: [workLinks] }),
  },
  integrations: [sitemap(), refreshBookmarks(), logRedirect()],
  vite: {
    plugins: [],
  },
  experimental: {
    incrementalBuild: true,
  },
  // Geist's files start at weight 400, but Astro builds the fallback fonts from these ranges, so they stay at 100.
  fonts: [
    splitFont("Orbitron", "--font-orbitron", "Orbitron", "400 900"),
    splitFont("Geist", "--font-geist-sans", "Geist", "100 900"),
    splitFont("Geist Mono", "--font-geist-mono", "GeistMono", "100 900"),
    splitFont("Geist Serif", "--font-geist-serif", "GeistSerif", "400"),
  ],
});
