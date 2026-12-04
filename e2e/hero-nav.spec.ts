import { expect, test, type Page } from "@playwright/test";

const nav = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const schemaCard = (page: Page) =>
  page.getByText("The Nexus design system and UI library components, based on Marathon.");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("focusing a region with the keyboard opens its card with the Enter hint, and Escape closes it", async ({
  page,
}) => {
  const schema = nav(page).getByRole("link", { name: "schema" });
  await page.evaluate(() => {
    document.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
  });
  await page.keyboard.press("Tab");
  await schema.focus();
  await expect(schema).toBeFocused();
  await expect(schemaCard(page)).toBeVisible();
  await expect(page.getByText("Enter", { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("img", { name: "Left click" }).last()).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(schemaCard(page)).toBeHidden();
  await expect(schema).toBeFocused();
});

test("hovering a region opens its card with the left-click hint", async ({ page }) => {
  await nav(page).getByRole("link", { name: "schema" }).hover();
  await expect(schemaCard(page)).toBeVisible();
  await expect(page.getByRole("img", { name: "Left click" }).last()).toBeVisible();
});

test("pressing a region follows its link", async ({ page }) => {
  await nav(page).getByRole("link", { name: "schema" }).click();
  await expect(page).toHaveURL(/\/schema(\/|$)/);
});
