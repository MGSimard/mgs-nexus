import { expect, test } from "@playwright/test";

test("moving through the roster shows each project, and Enter opens its dossier", async ({ page }) => {
  await page.goto("/work/web");
  await page.getByRole("option", { name: "Portfolio V4", exact: true }).click();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { level: 1, name: "MGS RECS", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/work\/web#mgs-recs$/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/work\/mgs-recs$/);
});

test("a project named in the hash is selected on load", async ({ page }) => {
  await page.goto("/work/web#simdraft");
  await expect(page.getByRole("option", { name: "SimDraft", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { level: 1, name: "SimDraft", exact: true })).toBeVisible();
});
