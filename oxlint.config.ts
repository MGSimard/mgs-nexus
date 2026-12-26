import { defineConfig } from "oxlint";
import plugin from "./scripts/lint-tests/plugin.ts";

const testingRules = Object.fromEntries(
  Object.keys(plugin.rules).map((rule) => [`${plugin.meta.name}/${rule}`, "error" as const])
);

// Oxlint is pinned to one exact version in package.json, because JS plugins are alpha and can break in any release.
export default defineConfig({
  // Rules that find mistakes, not style. In an `.astro` file they see the frontmatter and scripts, never the markup.
  categories: { correctness: "error" },
  options: { reportUnusedDisableDirectives: "error" },
  plugins: ["eslint", "import", "oxc", "typescript", "unicorn", "vitest"],
  jsPlugins: ["./scripts/lint-tests/plugin.ts"],
  ignorePatterns: [".agents", ".astro", ".claude", "dist", "node_modules"],
  rules: {
    ...testingRules,
    "import/no-duplicates": "error",
    "vitest/no-disabled-tests": "error",
    "vitest/no-focused-tests": "error",
  },
});
