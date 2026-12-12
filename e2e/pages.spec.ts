import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { firstOfEach, routeShape, sitemapURLs } from "./sitemap.ts";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const VARIANT_MARKS = [
  /aria-label="Capture 1"/,
  /aria-label="View full size"/,
  /> \(work in progress\)<\/span><\/h1>/,
  />Launch <span aria-hidden="true"/,
  />Source <span aria-hidden="true"/,
  /aria-label="Write-up"/,
  /<ul class="abilities"/,
  /<ul class="subject-links"/,
  /<ul class="section-links"/,
];
const TEMPLATE = /<main[^>]*?(data-astro-cid-\w+)/;
const LABEL_IN_NAME_EXCEPTION = { rule: "label-content-name-mismatch", target: "#landmark" };

const sampleKey = async (request: APIRequestContext, url: string) => {
  const html = await (await request.get(new URL(url).pathname)).text();
  const marks = VARIANT_MARKS.map((mark) => (mark.test(html) ? "1" : "0")).join("");
  return [routeShape(url), html.match(TEMPLATE)?.[1], marks].join(" ");
};

test("each route shape's canonical URL is the URL the sitemap lists for it", async ({ page, request }) => {
  const urls = await firstOfEach(await sitemapURLs(request), routeShape);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    await test.step(url, async () => {
      await page.goto(new URL(url).pathname);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", url);
    });
  }
});

test("each route shape and template variant, and the 404 page, pass the automated WCAG 2.1 AA checks", async ({
  page,
  request,
}) => {
  const urls = await firstOfEach(await sitemapURLs(request), (url) => sampleKey(request, url));
  const paths = [...urls.map((url) => new URL(url).pathname), "/404"];
  for (const path of paths) {
    await test.step(path, async () => {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page })
        .withTags(WCAG_TAGS)
        .disableRules(["color-contrast"])
        .analyze();
      const isException = (rule: string, target: unknown[]) =>
        rule === LABEL_IN_NAME_EXCEPTION.rule && target.length === 1 && target[0] === LABEL_IN_NAME_EXCEPTION.target;
      const unexplained = violations
        .map((violation) => ({
          ...violation,
          nodes: violation.nodes.filter((node) => !isException(violation.id, node.target)),
        }))
        .filter((violation) => violation.nodes.length > 0);
      expect(unexplained).toEqual([]);
    });
  }
});
