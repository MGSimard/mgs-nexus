# MGSIMARD NEXUS

`animus-intent → animus-build → animus-review → animus-pr`

For the interface: `animus-intent → animus-ui-prototype → animus-ui-design → animus-ui-polish → animus-ui-review → animus-pr`

## Task list

- [x] Build a Design System (Neo-Derelict)
- [x] Custom Components using UI SDK
- [ ] Pages
  - [x] Home
  - [x] Work
  - [x] Stack
  - [x] Intel
  - [ ] Design System (???)
  - [ ] Logs (reader and archive prototypes)
  - [x] 404
- [ ] Metadata Pass
- [x] Deploy to Cloudflare Workers

---

- [ ] Oxlint when full support is available
  - [ ] In `.vscode/settings.json`, turn on `"oxc.typeAware": true` and `"editor.codeActionsOnSave": { "source.fixAll.oxc": "always" }`

```ts
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [],
  env: {
    browser: true,
    node: true,
    builtin: true,
  },
  options: {
    typeAware: true,
    typeCheck: true,
  },
  ignorePatterns: [".agents", ".astro", ".claude", "dist", "node_modules"],
  plugins: ["eslint", "import", "jsdoc", "jsx-a11y", "node", "oxc", "promise", "typescript", "unicorn", "vitest"],
  jsPlugins: [],
  rules: {
    "import/no-duplicates": "warn",
    "typescript/array-type": ["warn", { default: "generic" }],
    "typescript/consistent-type-definitions": "error",
  },
});
```

## Cloudflare Workers

Astro builds the static site into `dist/`, including the custom 404 page and generated `_redirects`. Use `pnpm dev` for local development.

Connect `MGSimard/mgs-nexus` to the existing `nexus` Worker in [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/). Cloudflare will build and deploy each push to `master` from GitHub.

| Workers Builds setting | Value                        |
| ---------------------- | ---------------------------- |
| Production branch      | `master`                     |
| Preview builds         | Disabled                     |
| Root directory         | Repository root              |
| Build variable         | `NODE_VERSION=26`            |
| Build command          | `pnpm build`                 |
| Deploy command         | `pnpm exec cf deploy ./dist` |

Keep `mgsimard.dev` attached to `nexus` when switching repositories. The configuration disables `workers.dev` and preview URLs.

## Resources

- [Marathon | Game UI Database](https://www.gameuidatabase.com/gameData.php?id=2605)
- [Texture Codex](https://github.com/Battleroid/texture-codex)
- [MGS Exps | Marathon](https://mgs-exps.mgsimard.workers.dev/references/marathon)
- [MARATHON :: Behance](https://www.behance.net/gallery/205038723/MARATHON)
