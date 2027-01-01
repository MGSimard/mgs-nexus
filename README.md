# MGSIMARD NEXUS

`animus-intent → animus-build → animus-review → animus-pr`

For the interface: `animus-intent → animus-ui-prototype → animus-ui-design → animus-ui-polish → animus-ui-review → animus-pr`

## The Shrouded World

[The Shrouded World](docs/shrouded-world/README.md) is the setting for [Adventure](docs/shrouded-world/experiences/adventure/README.md), a pre-rendered point-and-click game. The game notes contain story spoilers.

Run `pnpm heliograph` to open the local [Heliograph scene editor](tools/heliograph/README.md) at [localhost:5180](http://localhost:5180/).

## Cloudflare Workers

Astro builds the static site into `dist/`, including the custom 404 page and `_redirects`, which is `public/_redirects` plus a rule that sends `/logs` to the latest Log. Use `pnpm dev` for local development.

Push directly to `master`. The commit hooks run locally. GitHub Actions runs CI once per push and cancels superseded runs. Pull requests are optional and opening one does not start CI.

When `check` and the Chromium, Firefox and WebKit jobs pass, the release job advances `production` to the same commit if it is still the head of `master`. [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) deploys that branch to the `nexus` Worker. A failed check leaves production unchanged. The browser jobs and the release run only when something the site is built from changed: `src/`, `public/`, the Astro, Cloudflare and TypeScript configs, or the packages. The list is in the `scope` job of `ci.yml`. Any other push runs only `check`, and goes along with the next site change. To retry a failed release, rerun the failed jobs on the original push. A manual workflow dispatch only runs the checks.

| Workers Builds setting | Value                        |
| ---------------------- | ---------------------------- |
| Production branch      | `production`                 |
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
