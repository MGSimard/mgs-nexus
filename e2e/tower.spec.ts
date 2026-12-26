import { expect, test, type Page } from "@playwright/test";

const menu = (page: Page) => page.getByRole("dialog", { name: "MGSIMARD" });
const SECTIONS = ["Work", "Stack", "Intel", "Logs"];

test("the landing page and the 404 page have no Tower, and on other pages its Menu holds the home link", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);

  await page.goto("/404");
  await expect(page.getByRole("link", { name: "Return to Map", exact: true })).toHaveAttribute("href", "/");
  await expect(page.getByRole("banner")).toHaveCount(0);

  await page.goto("/work/web");
  await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
  await expect(menu(page).getByRole("link", { name: "MGSIMARD home", exact: true })).toHaveAttribute("href", "/");
});

// Good test: it caught a Dossier jumping by the height of its picture the first time its capture changed.
test("on a phone, closing the Menu on a scrolled Dossier keeps the page where it was", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/deathrun");
  await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
  const scrolled = await page.evaluate(() => scrollY);
  expect(scrolled).toBeGreaterThan(0);

  await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
  await expect(menu(page).getByRole("navigation", { name: "Sections" }).getByRole("link")).toContainText(SECTIONS);

  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scrolled);
});
