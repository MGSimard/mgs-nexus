import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";
import { saveBookmarks } from "./src/integrations/save-bookmarks.ts";
import { logRedirect } from "./src/integrations/log-redirect.ts";
import { intelPages } from "./src/lib/intel.ts";
import { workLinks, workSubset } from "./src/lib/work-markdown.ts";

export default defineConfig({
  site: "https://mgsimard.dev",
  trailingSlash: "never",
  build: { format: "file" },
  prefetch: true,
  redirects: { "/work": "/work/web", "/intel": intelPages.resources.href },
  markdown: {
    processor: satteri({ mdastPlugins: [workSubset], hastPlugins: [workLinks] }),
  },
  integrations: [sitemap(), saveBookmarks(), logRedirect()],
  vite: {
    plugins: [],
  },
  experimental: {
    incrementalBuild: true,
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Orbitron",
      styles: ["normal"],
      weights: ["400 900"],
      display: "swap",
      cssVariable: "--font-orbitron",
    },
    {
      provider: fontProviders.local(),
      name: "Alloy Sans",
      cssVariable: "--font-alloy",
      options: {
        variants: [
          {
            src: ["./src/assets/fonts/AlloySans/AlloySans.woff2"],
            weight: "200 900",
            style: "normal",
            display: "swap",
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: "Maratype",
      cssVariable: "--font-maratype",
      options: {
        variants: [
          {
            src: ["./src/assets/fonts/maratype/Maratype.woff2"],
            weight: "400",
            style: "normal",
            display: "swap",
          },
        ],
      },
    },
    {
      provider: fontProviders.fontsource(),
      name: "Geist Mono",
      styles: ["normal"],
      weights: ["100 900"],
      display: "swap",
      cssVariable: "--font-geist-mono",
    },
    {
      provider: fontProviders.local(),
      name: "Geist Serif",
      cssVariable: "--font-geist-serif",
      options: {
        variants: [
          {
            src: ["./src/assets/fonts/GeistSerif/GeistSerif.woff2"],
            weight: "400",
            style: "normal",
            display: "swap",
          },
        ],
      },
    },
  ],
});
