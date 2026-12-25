import { expect, test, type Page } from "@playwright/test";

const nav = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const SUMMARY = "Finished and ongoing web & gamedev projects.";
const workRegion = (page: Page) => nav(page).getByRole("listitem").filter({ hasText: SUMMARY });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("focusing a region with the keyboard opens its card with the Enter hint, and Escape closes it", async ({
  page,
}) => {
  const work = nav(page).getByRole("link", { name: "work" });
  // Playwright's WebKit reaches links with neither Tab nor Option+Tab. So Tab is pressed without its effect, to count as
  // keyboard use, and the link is focused directly.
  await page.evaluate(() => {
    document.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
  });
  await page.keyboard.press("Tab");
  await work.focus();
  await expect(work).toBeFocused();
  await expect(workRegion(page).getByText(SUMMARY)).toBeVisible();
  await expect(workRegion(page).getByText("Enter", { exact: true })).toBeVisible();
  await expect(workRegion(page).locator('[data-input="pointer"]')).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(workRegion(page).getByText(SUMMARY)).toBeHidden();
  await expect(work).toBeFocused();
});

test("hovering a region opens its card with the left-click hint", async ({ page }) => {
  await nav(page).getByRole("link", { name: "work" }).hover();
  await expect(workRegion(page).getByText(SUMMARY)).toBeVisible();
  await expect(workRegion(page).locator('[data-input="pointer"]')).toBeVisible();
});

test("pressing a region follows its link", async ({ page }) => {
  await nav(page).getByRole("link", { name: "work" }).click();
  await expect(page).toHaveURL(/\/work(\/|$)/);
});
