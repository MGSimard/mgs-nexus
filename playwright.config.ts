import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./e2e/base-url.ts";

const CI = Boolean(process.env["CI"]);
// Tests that read only the HTML, which is the same in every engine, run in Chromium alone.
const grepInvert = /@one-engine/;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: CI,
  globalTimeout: 10 * 60 * 1000,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  ...(CI ? { workers: 1 } : {}),
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", grepInvert, use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", grepInvert, use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "pnpm preview --host 127.0.0.1",
    url: BASE_URL,
    reuseExistingServer: !CI,
  },
});
