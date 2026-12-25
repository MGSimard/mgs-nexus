import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { render } from "astro:content";
import { LOGS_TITLE } from "@/lib/consts";
import { elements, parseHtml, removeElements, toHtml } from "@/lib/html";
import { logPath, publishedLogs } from "@/lib/logs";

export const GET: APIRoute = async ({ site }) => {
  const container = await AstroContainer.create();
  const logs = await publishedLogs();
  const items = await Promise.all(
    logs.map(async (log) => {
      const { title, description, published, hero } = log.data;
      const link = new URL(logPath(log), site);
      const { Content } = await render(log);
      const body = parseHtml(await container.renderToString(Content));
      removeElements(body, ["script", "style", "iframe"]);
      if (hero) {
        const properties = { src: hero.src, alt: "" };
        body.children.unshift({ type: "element", tagName: "img", properties, children: [] });
      }
      for (const { tagName, properties } of elements(body)) {
        delete properties.srcSet;
        delete properties.loading;
        // Only a link's href. An inline SVG also uses href to point at its own parts, and a full URL breaks that.
        for (const name of tagName === "a" ? (["href"] as const) : (["src", "poster"] as const)) {
          const url = properties[name];
          if (url !== undefined) properties[name] = new URL(url, link).href;
        }
      }
      return { title, description, pubDate: published, link: link.href, content: toHtml(body) };
    })
  );
  return rss({
    title: LOGS_TITLE,
    description: "Writing by MGSimard.",
    site: site!,
    trailingSlash: false,
    items,
  });
};
