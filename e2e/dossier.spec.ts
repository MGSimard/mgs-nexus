import { expect, test } from "@playwright/test";

test("a project on both Work lists goes back to the one it was opened from", async ({ page }) => {
  await page.goto("/work/game#sonata-v2");
  await page.getByRole("option", { name: "Sonata V2", exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/work\/sonata-v2$/);
  await expect(page.getByRole("link", { name: "Back to Game", exact: true })).toHaveAttribute(
    "href",
    "/work/game#sonata-v2"
  );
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
  await dossier.getByRole("button", { name: "Next capture", exact: true }).press("Enter");
  const expand = page.getByRole("button", { name: "View full size", exact: true });
  await expand.press("Enter");
  await expect(viewer).toBeVisible();
  await expect(capture(viewer, 2)).toHaveAttribute("aria-selected", "true");
  await viewer.getByRole("button", { name: "Next capture", exact: true }).press("Enter");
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

test("in a short window the viewer shows the whole capture", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await page.goto("/work/deathrun");
  await page.getByRole("button", { name: "View full size", exact: true }).press("Enter");
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  await expect(viewer.getByRole("img", { name: /^DEATHRUN capture \d+$/ })).toBeInViewport({ ratio: 1 });
});

test("pressing the middle of a capture opens the viewer, and there it zooms in until Escape", async ({ page }) => {
  // On CI the slideshow could otherwise move on before the press, because pages answer slowly there.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/deathrun");
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  const zoom = viewer.getByRole("button", { name: "Zoom in", exact: true });
  await page.getByRole("img", { name: "DEATHRUN capture 1", exact: true }).first().click();
  await viewer.getByRole("img", { name: "DEATHRUN capture 1", exact: true }).click();
  await expect(zoom).toHaveAttribute("aria-pressed", "true");
  await expect(viewer.locator(".zoom img")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(zoom).toHaveAttribute("aria-pressed", "false");
  await viewer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(viewer).toBeHidden();
});
