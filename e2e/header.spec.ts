import { expect, test, type Page } from "@playwright/test";

const header = (page: Page) => page.getByRole("navigation", { name: "Sections" });
const TABS = ["Work", "Stack", "Intel", "Schema", "Logs"];

test("the landing page has no Header, and other pages have one with the home link and every section in order", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect(header(page)).toHaveCount(0);

  for (const path of ["/schema/button", "/404"]) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(header(page).getByRole("link")).toHaveText(TABS);
      await expect(
        page.getByRole("banner").getByRole("link", { name: "Guest, back to the Map", exact: true })
      ).toHaveAttribute("href", "/");
    });
  }
});

test.describe("the current section's tab is marked as the current page", () => {
  for (const [path, tab] of [
    ["/schema/button", "Schema"],
    ["/schema/info-card", "Schema"],
    ["/404", undefined],
  ] as const) {
    test(path, async ({ page }) => {
      await page.goto(path);
      const marked = header(page).locator('[aria-current="page"]');
      if (tab === undefined) {
        await expect(marked).toHaveCount(0);
      } else {
        await expect(marked).toHaveText(tab);
      }
    });
  }
});
