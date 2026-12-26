import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { expect, test } from "vitest";
import SiteNav from "./SiteNav.astro";

const container = await AstroContainer.create();

// Good test: it caught every built page marking no section as current, because built paths end in .html.
test.each([
  ["/work/game.html", ["/work/web", "/work/game"]],
  ["/logs.html", ["/logs"]],
  ["/outside-sections.html", []],
])("at the built path %s, the Menu and the Tower mark %j as current", async (path, expected) => {
  const html = await container.renderToString(SiteNav, { request: new Request(`https://mgsimard.dev${path}`) });
  const current = [...html.matchAll(/<[^>]*aria-current="page"[^>]*>/g)].map(
    ([tag]) => /href="([^"]*)"/.exec(tag)?.[1]
  );
  expect(current).toEqual(expected);
});
