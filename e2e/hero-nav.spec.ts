import { expect, test, type Page } from "@playwright/test";

const nav = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const schemaCard = (page: Page) =>
  page.getByText("The Nexus design system and UI library components, based on Marathon.");
const stackCard = (page: Page) =>
  page.getByRole("tooltip").filter({ hasText: "The tools, services and agent tooling currently in active use." });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("tabbing to a region opens its card with the Enter hint, and Escape closes it", async ({ page }) => {
  const schema = nav(page).getByRole("link", { name: "schema" });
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

test("an unbuilt region stays in the Tab order, and pressing it opens its card marked Disabled", async ({ page }) => {
  const stack = nav(page).getByRole("link", { name: "stack" });
  await expect(stack).toBeDisabled();
  await page.keyboard.press("Tab");
  await stack.focus();
  await expect(stack).toBeFocused();
  await expect(stackCard(page)).toBeVisible();
  await expect(page.getByText("Disabled", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Enter", { exact: true }).first()).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(stackCard(page)).toBeHidden();
  await stack.click({ force: true });
  await expect(stackCard(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("tapping an unbuilt region opens its card, and tapping it again closes it", async ({ page }) => {
    const stack = nav(page).getByRole("link", { name: "stack" });
    await stack.tap({ force: true });
    await expect(stackCard(page)).toBeVisible();
    await stack.tap({ force: true });
    await expect(stackCard(page)).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
  });
});
