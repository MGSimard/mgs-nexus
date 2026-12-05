import { expect, test } from "@playwright/test";

test("the play toggle is named for what pressing it does", async ({ page }) => {
  await page.goto("/work/deathrun");
  const pause = page.getByRole("button", { name: "Pause slideshow", exact: true });
  await expect(pause).toBeVisible();
  await pause.click();
  await expect(page.getByRole("button", { name: "Play slideshow", exact: true })).toBeVisible();
  await expect(pause).toHaveCount(0);
});

test("Next and Previous page through the captures", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/deathrun");
  const capture = (n: number) => page.getByRole("tab", { name: `Capture ${n}`, exact: true });
  await page.getByRole("button", { name: "Next capture", exact: true }).click();
  await expect(capture(2)).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Previous capture", exact: true }).click();
  await expect(capture(1)).toHaveAttribute("aria-selected", "true");
});

test("a project with one capture shows it without slideshow controls", async ({ page }) => {
  await page.goto("/work/simdraft");
  await expect(page.getByRole("img", { name: "SimDraft capture", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /slideshow|capture/i })).toHaveCount(0);
});
