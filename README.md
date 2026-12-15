# MGSIMARD NEXUS

`grill-with-docs → to-spec → to-tickets → implement → code-review → retro`

## Task list

- [ ] Build a Design System (Marathon, Neo-Industrialism)
- [ ] Custom Components using UI SDK
- [ ] Pages
  - [ ] Home
  - [ ] Projects (WORK)
  - [ ] mgs-recs (LOADOUT)
  - [ ] mgs-exps (INTEL)
  - [ ] Design System (???)
  - [ ] Logs (reader and archive prototypes)
  - [ ] 404
- [ ] Metadata Pass
- [ ] Deploy to Cloudflare Workers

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

At launch, connect `MGSimard/mgs-nexus` to `mgsimard-nexus` in [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/). Cloudflare will build and deploy each push to `master` from GitHub.

| Workers Builds setting | Value                        |
| ---------------------- | ---------------------------- |
| Production branch      | `master`                     |
| Preview builds         | Disabled                     |
| Root directory         | Repository root              |
| Build variable         | `NODE_VERSION=26`            |
| Build command          | `pnpm build`                 |
| Deploy command         | `pnpm exec cf deploy ./dist` |

The Worker has no domain configured and its `workers.dev` and preview URLs are disabled. Connect `mgsimard.dev` only at launch.

## Resources

- [Marathon | Game UI Database](https://www.gameuidatabase.com/gameData.php?id=2605)
- [Texture Codex](https://github.com/Battleroid/texture-codex)
- [MGS Exps | Marathon](https://mgs-exps.mgsimard.workers.dev/references/marathon)
- [MARATHON :: Behance](https://www.behance.net/gallery/205038723/MARATHON)
