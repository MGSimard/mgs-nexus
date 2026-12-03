import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { expect, test } from "vitest";
import SiteNav from "./SiteNav.astro";

const container = await AstroContainer.create();

test.each([
  ["/work.html", "/work"],
  ["/logs.html", "/logs"],
])("at the built path %s, the only current links are the tab and the menu link to %s", async (path, section) => {
  const html = await container.renderToString(SiteNav, { request: new Request(`https://mgsimard.dev${path}`) });
  const current = [...html.matchAll(/<[^>]*aria-current="page"[^>]*>/g)].map(
    ([tag]) => /href="([^"]*)"/.exec(tag)?.[1]
  );
  expect(current).toEqual([section, section]);
});
