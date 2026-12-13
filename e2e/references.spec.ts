import { expect, test } from "@playwright/test";

test("opening an image in a later section shows that image full size", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/intel/references/marathon");
  await page.getByRole("button", { name: "Samuel Jutras 3", exact: true }).click();
  const viewer = page.getByRole("dialog", { name: "Marathon images", exact: true });
  await expect(viewer.getByRole("img", { name: "Samuel Jutras 3", exact: true })).toBeInViewport();
});
