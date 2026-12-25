import AxeBuilder from "@axe-core/playwright";
import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { BASE_URL } from "./base-url.ts";
import { firstOfEach, routeShape, sitemapURLs } from "./sitemap.ts";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
// One mark for each branch a template can render. A new branch needs its mark here, or its pages count as the same as
// the others and are never checked.
const VARIANT_MARKS = [
  /aria-label="Capture 1"/,
  /<carousel-position/,
  /aria-label="View full size"/,
  /> \(work in progress\)<\/span><\/h1>/,
  /aria-label="Launch (site|game)"/,
  /aria-label="Source on GitHub"/,
  /aria-label="Write-up"/,
  /<ul class="abilities"/,
  / links<\/ui-popover-title>/,
  /<div class="title"/,
  /<\/h2>\s*<a href/,
];
const TEMPLATE = /<main[^>]*?(data-astro-cid-\w+)/;

const sampleKey = async (api: APIRequestContext, url: string) => {
  const html = await (await api.get(new URL(url).pathname, { failOnStatusCode: true })).text();
  const marks = VARIANT_MARKS.map((mark) => (mark.test(html) ? "1" : "0")).join("");
  return [routeShape(url), html.match(TEMPLATE)?.[1], marks].join(" ");
};

const samplePaths = async () => {
  const api = await request.newContext({ baseURL: BASE_URL });
  try {
    const urls = await firstOfEach(await sitemapURLs(api), (url) => sampleKey(api, url));
    return [...urls.map((url) => new URL(url).pathname), "/404"];
  } finally {
    await api.dispose();
  }
};

test("each route shape's canonical URL is the URL the sitemap lists for it", async ({ page, request }) => {
  const urls = await firstOfEach(await sitemapURLs(request), routeShape);
  for (const url of urls) {
    await test.step(url, async () => {
      const response = await page.goto(new URL(url).pathname);
      expect(response?.status(), url).toBe(200);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", url);
    });
  }
});

const scrollAreasMeasured = () =>
  [...document.querySelectorAll("ui-scroll-area-viewport")].every(
    (viewport) =>
      viewport.scrollHeight <= viewport.clientHeight || viewport.closest("ui-scroll-area[data-overflow-y]") !== null
  );

// This list comes from the running site while the file loads, so `playwright test --list` fails unless
// `pnpm preview --host 127.0.0.1` is already running.
for (const path of await samplePaths()) {
  test(`${path} passes the automated WCAG 2.1 AA checks`, async ({ page }) => {
    const response = await page.goto(path);
    if (path === "/404") {
      expect([200, 404]).toContain(response?.status());
      await expect(page.getByRole("heading", { name: "Signal Lost" })).toBeVisible();
    } else {
      expect(response?.status(), path).toBe(200);
    }
    await page.waitForFunction(scrollAreasMeasured);
    const { violations } = await new AxeBuilder({ page })
      .withTags(WCAG_TAGS)
      // Contrast is judged by eye, see docs/design/colors.md.
      .disableRules(["color-contrast"])
      .analyze();
    expect(violations).toEqual([]);
  });
}
