import { expect, test, type Page } from "@playwright/test";

const sectionNav = (page: Page) => page.getByRole("navigation", { name: "Sections" });
const TABS = ["Work", "Stack", "Intel", "Logs", "Schema"];

test("the landing page has no Header, and other pages have one with the home link and every section in order", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect(sectionNav(page)).toHaveCount(0);

  for (const path of ["/schema/button", "/404"]) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(sectionNav(page).getByRole("link")).toHaveText(TABS);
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
      const marked = sectionNav(page).locator('[aria-current="page"]');
      if (tab === undefined) {
        await expect(marked).toHaveCount(0);
      } else {
        await expect(marked).toHaveText(tab);
      }
    });
  }
});

test("on a narrow screen the sections move into a menu that marks the current one and closes when the screen widens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/schema/button");
  await expect(sectionNav(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "MGSIMARD" });
  await expect(menu.getByRole("link")).toHaveText(TABS);
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Schema");

  await page.setViewportSize({ width: 1200, height: 740 });
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
  await page.getByRole("banner").getByRole("link", { name: "Guest, back to the Map", exact: true }).click();
  await expect(page).toHaveURL("/");
});
