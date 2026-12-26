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
  - [ ] Logs (built, waiting for the first Log)
  - [x] 404
- [x] Metadata Pass
- [x] Deploy to Cloudflare Workers

---

- [ ] Oxlint for the whole codebase when full support is available: merge this into `oxlint.config.ts`, which runs the testing rules
  - [ ] In `.vscode/settings.json`, turn on `"oxc.typeAware": true` and `"editor.codeActionsOnSave": { "source.fixAll.oxc": "always" }`

```ts
import { defineConfig } from "oxlint";

export default defineConfig({
  env: {
    browser: true,
    node: true,
    builtin: true,
  },
  options: {
    typeAware: true,
    typeCheck: true,
  },
  plugins: ["eslint", "import", "jsdoc", "jsx-a11y", "node", "oxc", "promise", "typescript", "unicorn", "vitest"],
  rules: {
    "import/no-duplicates": "warn",
    "typescript/array-type": ["warn", { default: "generic" }],
    "typescript/consistent-type-definitions": "error",
  },
});
```

## Cloudflare Workers

Astro builds the static site into `dist/`, including the custom 404 page and `_redirects`, which is `public/_redirects` plus a rule that sends `/logs` to the latest Log. Use `pnpm dev` for local development.

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) builds each push to `master` and deploys it to the `nexus` Worker.

| Workers Builds setting | Value                        |
| ---------------------- | ---------------------------- |
| Production branch      | `master`                     |
| Preview builds         | Disabled                     |
| Root directory         | Repository root              |
| Build variable         | `NODE_VERSION=26`            |
| Build command          | `pnpm build`                 |
| Deploy command         | `pnpm exec cf deploy ./dist` |

`cloudflare.config.ts` turns off `workers.dev` and preview URLs. `mgsimard.dev` is attached to `nexus` in the Cloudflare dashboard.

## Resources

- [Marathon | Game UI Database](https://www.gameuidatabase.com/gameData.php?id=2605)
- [Texture Codex](https://github.com/Battleroid/texture-codex)
- [MGS Exps | Marathon](https://mgs-exps.mgsimard.workers.dev/references/marathon)
- [MARATHON :: Behance](https://www.behance.net/gallery/205038723/MARATHON)
