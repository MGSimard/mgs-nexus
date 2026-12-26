import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { expect, test } from "vitest";
import BaseHead from "./BaseHead.astro";

// The container doesn't read `site` by itself. `astroConfig` is typed but isn't in Astro's docs. Astro sets
// `SITE` from the real config, and importing astro.config.ts for it would load every integration.
const container = await AstroContainer.create({ astroConfig: { site: import.meta.env.SITE } });

const renderAt = (url: string) =>
  container.renderToString(BaseHead, {
    props: { title: "Title", description: "Description" },
    request: new Request(url),
  });

test.each([
  ["https://mgsimard.dev/about.html", "https://mgsimard.dev/about"],
  ["https://mgsimard.dev/intel/index.html", "https://mgsimard.dev/intel"],
  ["https://mgsimard.dev/intel/snapshots.html", "https://mgsimard.dev/intel/snapshots"],
  ["https://mgsimard.dev/about", "https://mgsimard.dev/about"],
])("canonical and og:url for %s are %s", async (url, canonical) => {
  const html = await renderAt(url);
  expect(html).toContain(`<link rel="canonical" href="${canonical}">`);
  expect(html).toContain(`<meta property="og:url" content="${canonical}">`);
});
