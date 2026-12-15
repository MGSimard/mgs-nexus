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

test("the viewer opens on the dossier's capture and hands back the one last viewed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/deathrun");
  const dossier = page.getByRole("region", { name: "DEATHRUN captures", exact: true });
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  const capture = (scope: typeof dossier, n: number) => scope.getByRole("tab", { name: `Capture ${n}`, exact: true });
  await dossier.getByRole("button", { name: "Next capture", exact: true }).click();
  const expand = page.getByRole("button", { name: "View full size", exact: true });
  await expand.click();
  await expect(viewer).toBeVisible();
  await expect(capture(viewer, 2)).toHaveAttribute("aria-selected", "true");
  await viewer.getByRole("button", { name: "Next capture", exact: true }).click();
  await expect(capture(viewer, 3)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(capture(dossier, 3)).toHaveAttribute("aria-selected", "true");
  await expect(expand).toBeFocused();
});

test("on a phone, Back, Source and Launch are in view when the dossier opens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/mgs-recs");
  const back = page.getByRole("link", { name: "Back to Web", exact: true });
  const source = page.getByRole("link", { name: "Source on GitHub", exact: true });
  const launch = page.getByRole("link", { name: "Launch site", exact: true });
  for (const link of [back, source, launch]) await expect(link).toBeInViewport({ ratio: 1 });
  await expect(back).toHaveAttribute("href", "/work/web#mgs-recs");
  await expect(page.getByRole("link", { name: "Game", exact: true })).toHaveCount(0);
  await expect(source).toHaveAttribute("href", "https://github.com/MGSimard/mgs-recs/");
  await expect(launch).toHaveAttribute("href", "https://mgs-recs.netlify.app/");
});

test("on a phone, a tap on either side of the viewer's capture pages through it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/deathrun");
  await page.getByRole("button", { name: "View full size", exact: true }).click();
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  const capture = (n: number) => viewer.getByRole("tab", { name: `Capture ${n}`, exact: true });
  const shot = viewer.getByRole("img", { name: "DEATHRUN capture", exact: true });
  const tap = async (across: number) => {
    const box = (await shot.boundingBox())!;
    await shot.click({ position: { x: box.width * across, y: box.height / 2 } });
  };
  await expect(viewer.getByRole("button", { name: /Previous capture|Next capture/ })).toHaveCount(0);
  await tap(0.9);
  await expect(capture(2)).toHaveAttribute("aria-selected", "true");
  await tap(0.5);
  await tap(0.1);
  await expect(capture(1)).toHaveAttribute("aria-selected", "true");
});

test("in a short window the viewer shows the whole capture", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await page.goto("/work/deathrun");
  await page.getByRole("button", { name: "View full size", exact: true }).click();
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  await expect(viewer.getByRole("img", { name: "DEATHRUN capture", exact: true })).toBeInViewport({ ratio: 1 });
});

test("clicking a capture opens the viewer and stops the slideshow", async ({ page }) => {
  await page.goto("/work/deathrun");
  await page.getByRole("img", { name: "DEATHRUN capture", exact: true }).first().click();
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  await expect(viewer).toBeVisible();
  await viewer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(viewer).toBeHidden();
  await expect(page.getByRole("button", { name: "Play slideshow", exact: true })).toBeVisible();
});
