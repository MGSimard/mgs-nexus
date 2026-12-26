import type { Config } from "stylelint";
import designRules from "./scripts/lint-css.ts";

const why: Record<string, string> = {
  "border-radius": "Corners are square. The few that aren't are listed in docs/design/layout.md.",
  "box-shadow":
    "Nothing casts a shadow except on the landing page. Use a 1px edge, a fill or a gap (docs/design/layout.md).",
  "font-family": "Use a --font-* token (docs/design/typography.md).",
  "z-index": "Stay between -2 and 3, inside a root with `isolation: isolate` (docs/design/layout.md).",
};

const allow = (more: Record<string, string[]> = {}): NonNullable<Config["rules"]> => ({
  "declaration-property-value-allowed-list": [
    {
      "border-radius": ["0", "/^var\\(/", ...(more["border-radius"] ?? [])],
      "box-shadow": ["none", "/^inset /", ...(more["box-shadow"] ?? [])],
      "font-family": ["inherit", "/^var\\(\\s*--font-/"],
      "z-index": ["/^(-[12]|[0-3])$/", ...(more["z-index"] ?? [])],
    },
    { message: (property: string) => why[property] ?? "" },
  ],
});

// Only rules from DESIGN.md and docs/design/. A new exception goes in the doc first, then under `overrides`.
export default {
  plugins: designRules,
  reportNeedlessDisables: true,
  reportDescriptionlessDisables: true,
  rules: {
    ...allow(),
    "mgs-design/hover-in-query": true,
    "mgs-design/known-token": true,
    "color-no-hex": [
      true,
      { message: "Use a token from src/css/global.css, or oklch() for a colour docs/design/colors.md lists." },
    ],
    "declaration-property-value-disallowed-list": [
      { "/./": ["/\\b100vh\\b/"] },
      { message: "Use 100dvh. 100vh is taller than the visible page on phones (docs/design/layout.md)." },
    ],
    "media-feature-range-notation": [
      "context",
      { message: "Write (width < 52rem) instead of min- or max- (docs/design/layout.md)." },
    ],
    "media-feature-name-unit-allowed-list": [
      { "/width$|height$/": ["rem"] },
      { message: "Write breakpoints in rem. Start with 52rem (docs/design/layout.md)." },
    ],
  },
  overrides: [
    { files: ["**/*.astro"], customSyntax: "postcss-html" },
    // Its variables are optional, with a fallback beside each one.
    { files: ["src/css/reset.css"], rules: { "mgs-design/known-token": null } },
    { files: ["src/css/global.css"], rules: allow({ "z-index": ["1000"] }) },
    { files: ["src/components/ShellSelect.astro"], rules: allow({ "border-radius": ["0.125rem", "999px"] }) },
    { files: ["src/pages/work/*.astro"], rules: allow({ "border-radius": ["0.25rem"] }) },
    { files: ["**/InfoCardFooter.astro"], rules: allow({ "border-radius": ["0.2rem"] }) },
    { files: ["**/InfoCard.astro"], rules: allow({ "box-shadow": ["0 12px 32px oklch(0 0 0 / 0.45)"] }) },
  ],
} satisfies Config;
