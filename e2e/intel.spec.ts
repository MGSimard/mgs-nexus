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

test("opening INT2 with a search in the URL shows only the matching cards", async ({ page }) => {
  await page.goto("/intel/int2?q=supply+chain");
  const posts = page.getByRole("list", { name: "Saved posts" }).getByRole("link", { name: "View post on X" });
  await expect(posts).toHaveCount(1);
  await expect(posts).toHaveAttribute("href", "https://x.com/feross/status/2038867034419982449");
});
