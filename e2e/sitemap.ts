import type { APIRequestContext } from "@playwright/test";

const LOC = /<loc>([^<]+)<\/loc>/g;

const locs = async (request: APIRequestContext, path: string): Promise<string[]> => {
  const xml = await (await request.get(path, { failOnStatusCode: true })).text();
  const urls = [...xml.matchAll(LOC)].map(([, loc = ""]) => loc.trim()).filter(Boolean);
  if (!urls.length) throw new Error(`No URLs found in ${path}`);
  return urls;
};

/** Every page in the sitemap, with the HTML it was built to. Leaves out `/logs` once it redirects to the latest Log. */
export const sitemapPages = async (request: APIRequestContext) => {
  const sitemaps = await locs(request, "/sitemap-index.xml");
  const urls = await Promise.all(sitemaps.map((sitemap) => locs(request, new URL(sitemap).pathname)));
  const pages = await Promise.all(
    urls.flat().map(async (url) => {
      const path = new URL(url).pathname;
      return { url, path, html: await (await request.get(path, { failOnStatusCode: true })).text() };
    })
  );
  return pages.filter(({ html }) => !html.includes('http-equiv="refresh"'));
};
