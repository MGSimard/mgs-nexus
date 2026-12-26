import { expect, test, type Locator, type Page } from "@playwright/test";

const pressAcross = async (picture: Locator, across: number) => {
  const box = (await picture.boundingBox())!;
  await picture.page().mouse.click(box.x + box.width * across, box.y + box.height / 2);
};

/**
 * Opens a Dossier with page time standing still. CI draws the captures without a graphics card, so slowly that the
 * slideshow would walk on by itself before the test gets to use it.
 */
const openStill = async (page: Page) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/work/deathrun");
  // The page finds out in its first frame whether it has WebGL 2, and CI's Firefox doesn't. Used before that, it does nothing.
  await page.clock.fastForward(50);
};

/**
 * Moves page time on, a frame at a time, until the walk has reached a capture. In Safari CI can take seconds to draw one
 * frame, so waiting for it in real time runs out.
 */
const walkTo = async (page: Page, n: number) => {
  const capture = page.getByRole("tab", { name: `Capture ${n}`, exact: true });
  await expect(async () => {
    await page.clock.fastForward(50);
    expect(await capture.getAttribute("aria-selected")).toBe("true");
  }).toPass({ intervals: [50] });
};

test("a slideshow that was used starts again once it is left alone", async ({ page }) => {
  await openStill(page);
  const capture = (n: number) => page.getByRole("tab", { name: `Capture ${n}`, exact: true });
  await pressAcross(page.getByRole("img", { name: "DEATHRUN capture 1", exact: true }).first(), 0.9);
  await expect(capture(2)).toHaveAttribute("aria-selected", "true");
  await page.getByRole("heading", { level: 1 }).hover();
  // The first jump starts the slideshow again, and the second lets it walk on.
  await page.clock.fastForward(6000);
  await page.clock.fastForward(6000);
  await expect(capture(3)).toHaveAttribute("aria-selected", "true");
});

test("a press on either side of a capture pages through the captures", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/deathrun");
  const capture = (n: number) => page.getByRole("tab", { name: `Capture ${n}`, exact: true });
  const picture = (n: number) => page.getByRole("img", { name: `DEATHRUN capture ${n}`, exact: true }).first();
  await pressAcross(picture(1), 0.9);
  await expect(capture(2)).toHaveAttribute("aria-selected", "true");
  // Safari rounds the frame's edges to whole pixels, so a fraction of a pixel counts as out of view.
  await expect(picture(2)).toBeInViewport({ ratio: 0.99 });
  await pressAcross(picture(2), 0.1);
  await expect(capture(1)).toHaveAttribute("aria-selected", "true");
});

test("dragging a capture aside moves to the next one and doesn't open the viewer", async ({ page }) => {
  await openStill(page);
  const box = (await page.getByRole("img", { name: "DEATHRUN capture 1", exact: true }).boundingBox())!;
  const middle = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.85, middle);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.1, middle, { steps: 12 });
  await page.mouse.up();
  await walkTo(page, 2);
  await expect(page.getByRole("dialog", { name: "DEATHRUN captures", exact: true })).toBeHidden();
});

test("the wheel over the captures moves to the next one", async ({ page }) => {
  await openStill(page);
  await page.getByRole("region", { name: "DEATHRUN captures", exact: true }).hover();
  await page.mouse.wheel(0, 480);
  await walkTo(page, 2);
});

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

test("in the viewer, a press pages on either side of the capture and zooms in its middle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/deathrun");
  await page.getByRole("button", { name: "View full size", exact: true }).press("Enter");
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  const capture = (n: number) => viewer.getByRole("tab", { name: `Capture ${n}`, exact: true });
  const shot = viewer.getByRole("img", { name: /^DEATHRUN capture \d+$/ });
  const zoom = viewer.getByRole("button", { name: "Zoom in", exact: true });
  await pressAcross(shot, 0.9);
  await expect(capture(2)).toHaveAttribute("aria-selected", "true");
  await pressAcross(shot, 0.5);
  await expect(zoom).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(zoom).toHaveAttribute("aria-pressed", "false");
  await pressAcross(shot, 0.1);
  await expect(capture(1)).toHaveAttribute("aria-selected", "true");
});

test("in a short window the viewer shows the whole capture", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await page.goto("/work/deathrun");
  await page.getByRole("button", { name: "View full size", exact: true }).press("Enter");
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  await expect(viewer.getByRole("img", { name: /^DEATHRUN capture \d+$/ })).toBeInViewport({ ratio: 1 });
});

test("clicking the middle of a capture opens the viewer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/deathrun");
  await page.getByRole("img", { name: "DEATHRUN capture 1", exact: true }).first().click();
  const viewer = page.getByRole("dialog", { name: "DEATHRUN captures", exact: true });
  await expect(viewer).toBeVisible();
  await viewer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(viewer).toBeHidden();
});
