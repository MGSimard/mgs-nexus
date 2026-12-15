import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "nexus",
    compatibilityDate: "2026-12-15",
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
