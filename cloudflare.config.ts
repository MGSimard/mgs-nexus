import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "nexus",
    compatibilityDate: "2026-12-10",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      logs: { enabled: true },
    },
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
