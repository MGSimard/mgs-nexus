import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { render } from "astro:content";
import { load } from "cheerio";
import { LOGS_TITLE } from "@/lib/consts";
import { logPath, publishedLogs } from "@/lib/logs";

export const GET: APIRoute = async ({ site }) => {
  const container = await AstroContainer.create();
  const logs = await publishedLogs();
  const items = await Promise.all(
    logs.map(async (log) => {
      const { title, description, published, hero } = log.data;
      const link = new URL(logPath(log), site);
      const { Content } = await render(log);
      const $ = load(await container.renderToString(Content), null, false);
      if (hero) $.root().prepend($("<img>").attr({ src: hero.src, alt: "" }));
      $("script, style, iframe").remove();
      $("img").removeAttr("srcset").removeAttr("loading");
      for (const attr of ["href", "src"]) {
        $(`[${attr}]`).each((_, el) => {
          $(el).attr(attr, new URL($(el).attr(attr)!, link).href);
        });
      }
      return { title, description, pubDate: published, link: link.href, content: $.html() };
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
