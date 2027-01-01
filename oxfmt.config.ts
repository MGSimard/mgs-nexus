import { defineConfig } from "oxfmt";

export default defineConfig({
  // Empty on purpose: an object turns on formatting for Astro code blocks in MDX, and `true` doesn't.
  // Those blocks need @astrojs/compiler-rs from package.json. `.astro` files are formatted either way.
  astro: {},
  ignorePatterns: [".agents", ".astro", ".claude", "dist", "node_modules"],
  semi: true,
  tabWidth: 2,
  printWidth: 120,
  singleQuote: false,
  trailingComma: "es5",
  bracketSameLine: true,
});
