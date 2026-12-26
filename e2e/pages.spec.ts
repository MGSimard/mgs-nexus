import AxeBuilder from "@axe-core/playwright";
import { expect, request, test } from "@playwright/test";
import { BASE_URL } from "./base-url.ts";
import { sitemapPages } from "./sitemap.ts";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
// One mark for each branch a template can render. A new branch needs its mark here, or its pages count as the same as
// the others and are never checked.
const VARIANT_MARKS = [
  /aria-label="Capture 1"/,
  /alt="[^"]* capture"/,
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

/** The pages that show something no page before them does: a route shape, a template, or a mark that is there or not. */
const samplePaths = async () => {
  const api = await request.newContext({ baseURL: BASE_URL });
  const seen = new Set<string>();
  const adds = ({ path, html }: { path: string; html: string }) => {
    const template = `${path.replace(/[^/]+$/, "*")} ${html.match(TEMPLATE)?.[1]}`;
    const shown = [template, ...VARIANT_MARKS.map((mark) => `${template} ${mark} ${mark.test(html)}`)];
    const fresh = shown.filter((part) => !seen.has(part));
    fresh.forEach((part) => seen.add(part));
    return fresh.length > 0;
  };
  try {
    return [...(await sitemapPages(api)).filter(adds).map(({ path }) => path), "/404"];
  } finally {
    await api.dispose();
  }
};

test(
  "every page gives the URL the sitemap lists for it as its canonical URL and og:url",
  { tag: "@one-engine" },
  async ({ request }) => {
    const pages = await sitemapPages(request);
    const listed = pages.map(({ url }) => url);
    const given = (tag: RegExp) => pages.map(({ html }) => html.match(tag)?.[1]);
    expect(given(/<link rel="canonical" href="([^"]*)"/)).toEqual(listed);
    expect(given(/<meta property="og:url" content="([^"]*)"/)).toEqual(listed);
  }
);

const scrollAreasMeasured = () =>
  [...document.querySelectorAll("ui-scroll-area-viewport")].every(
    (viewport) =>
      viewport.scrollHeight <= viewport.clientHeight || viewport.closest("ui-scroll-area[data-overflow-y]") !== null
  );

// Good test: it caught a write-up panel the keyboard couldn't reach.
// This list comes from the running site while the file loads, so `playwright test --list` fails unless
// `pnpm preview --host 127.0.0.1` is already running.
for (const path of await samplePaths()) {
  test(`${path} passes the automated WCAG 2.1 AA checks`, { tag: "@one-engine" }, async ({ page }) => {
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
