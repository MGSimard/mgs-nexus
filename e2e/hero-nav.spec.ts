import { expect, test, type Page } from "@playwright/test";

const nav = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const SUMMARY = "Finished & ongoing web & gamedev projects.";
const workRegion = (page: Page) => nav(page).getByRole("listitem").filter({ hasText: SUMMARY });

// Good test: it caught a card that stayed shut when its region was reached before the card's code had loaded.
test("focusing a region with the keyboard opens its card with the Enter hint, and Escape closes it", async ({
  page,
}) => {
  // The card's code arrives only once the link has focus. Left to chance, it sometimes arrived between the key press and
  // the focus below, which a real Tab never leaves room for, and the test failed.
  const focused = Promise.withResolvers<void>();
  await page.route(/\/hover-card\./, async (route) => {
    await focused.promise;
    await route.continue();
  });
  const asked = page.waitForRequest(/\/hover-card\./);
  // Safari's load event waits for that code, so this can't.
  await page.goto("/", { waitUntil: "commit" });
  await asked;
  const work = nav(page).getByRole("link", { name: "work" });
  // Playwright's WebKit reaches links with neither Tab nor Option+Tab. So Tab is pressed without its effect, to count as
  // keyboard use, and the link is focused directly.
  await page.evaluate(() => {
    document.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
  });
  await page.keyboard.press("Tab");
  await work.focus();
  await expect(work).toBeFocused();
  focused.resolve();
  await expect(workRegion(page).getByText(SUMMARY)).toBeVisible();
  await expect(workRegion(page).getByText("Enter", { exact: true })).toBeVisible();
  await expect(workRegion(page).locator('[data-input="pointer"]')).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(workRegion(page).getByText(SUMMARY)).toBeHidden();
  await expect(work).toBeFocused();

  // Once the code is there, another part of it gives the card its hint.
  const stackRegion = nav(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: "stack" }) });
  await stackRegion.getByRole("link").focus();
  await expect(stackRegion.getByText("Enter", { exact: true })).toBeVisible();
});

test("hovering a region opens its card with the left-click hint, and pressing it follows its link", async ({
  page,
}) => {
  await page.goto("/");
  const work = nav(page).getByRole("link", { name: "work" });
  await work.hover();
  await expect(workRegion(page).getByText(SUMMARY)).toBeVisible();
  await expect(workRegion(page).locator('[data-input="pointer"]')).toBeVisible();
  await work.click();
  await expect(page).toHaveURL(/\/work(\/|$)/);
});
