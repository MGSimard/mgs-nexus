import type { APIRequestContext } from "@playwright/test";

const LOC = /<loc>([^<]+)<\/loc>/g;

const locs = async (request: APIRequestContext, path: string): Promise<string[]> => {
  const xml = await (await request.get(path)).text();
  return [...xml.matchAll(LOC)].map(([, loc = ""]) => loc);
};

export const sitemapURLs = async (request: APIRequestContext): Promise<string[]> => {
  const sitemaps = await locs(request, "/sitemap-index.xml");
  const pages = await Promise.all(sitemaps.map((sitemap) => locs(request, new URL(sitemap).pathname)));
  return pages.flat();
};

export const routeShape = (url: string): string => new URL(url).pathname.replace(/[^/]+$/, "*");

export const firstOfEach = async <T>(items: T[], key: (item: T) => string | Promise<string>): Promise<T[]> => {
  const keys = await Promise.all(items.map(key));
  return items.filter((_, i) => keys.indexOf(keys[i]!) === i);
};
