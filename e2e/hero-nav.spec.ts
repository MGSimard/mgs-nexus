import { expect, test, type Page } from "@playwright/test";

const nav = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const workCard = (page: Page) => page.getByText("Finished and ongoing web & gamedev projects.");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("tabbing to a region opens its card with the Enter hint, and Escape closes it", async ({ page }) => {
  const work = nav(page).getByRole("link", { name: "work" });
  await page.keyboard.press("Tab");
  await expect(work).toBeFocused();
  await expect(workCard(page)).toBeVisible();
  await expect(page.getByText("Enter", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("img", { name: "Left click" }).first()).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(workCard(page)).toBeHidden();
  await expect(work).toBeFocused();
});

test("hovering a region opens its card with the left-click hint", async ({ page }) => {
  await nav(page).getByRole("link", { name: "work" }).hover();
  await expect(workCard(page)).toBeVisible();
  await expect(page.getByRole("img", { name: "Left click" }).first()).toBeVisible();
});

test("pressing a region follows its link", async ({ page }) => {
  await nav(page).getByRole("link", { name: "work" }).click();
  await expect(page).toHaveURL(/\/work$/);
});
