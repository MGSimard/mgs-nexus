import { expect, test } from "@playwright/test";

test("searching Resources narrows the list and keeps the search in the URL", async ({ page }) => {
  await page.goto("/intel/resources");
  const links = page.getByRole("list", { name: "Saved links" });
  await expect(links.getByRole("link", { name: "GSAP", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search" }).pressSequentially("ui.shadcn.com");
  await expect(links.getByRole("link", { name: "GSAP", exact: true })).toBeHidden();
  await expect(links.getByRole("link", { name: "shadcn/ui", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/intel\/resources\?q=ui\.shadcn\.com$/);
});

test("opening Bookmarks with a search in the URL shows only the matching cards", async ({ page }) => {
  await page.goto("/intel/bookmarks?q=supply+chain");
  const posts = page.getByRole("list", { name: "Saved posts" }).getByRole("link", { name: /'s post on X$/ });
  await expect(posts).toHaveCount(1);
  await expect(posts).toHaveAttribute("href", "https://x.com/feross/status/2038867034419982449");
});
