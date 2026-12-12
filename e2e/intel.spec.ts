import { expect, test } from "@playwright/test";

test("searching INT1 narrows the table and keeps the search in the URL", async ({ page }) => {
  await page.goto("/intel/int1");
  const table = page.getByRole("table", { name: "Saved links" });
  await expect(table.getByRole("link", { name: "GSAP", exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search" }).pressSequentially("ui.shadcn.com");
  await expect(table.getByRole("link", { name: "GSAP", exact: true })).toBeHidden();
  await expect(table.getByRole("link", { name: "shadcn/ui", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/intel\/int1\?q=ui\.shadcn\.com$/);
});
