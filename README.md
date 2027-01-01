# MGSIMARD NEXUS

`animus-intent → animus-build → animus-review → animus-pr`

For the interface: `animus-intent → animus-ui-prototype → animus-ui-design → animus-ui-polish → animus-ui-review → animus-pr`

## The Shrouded World

[The Shrouded World](docs/shrouded-world/README.md) is the setting for [Adventure](docs/shrouded-world/experiences/adventure/README.md), a pre-rendered point-and-click game. The game notes contain story spoilers.

Run `pnpm heliograph` to open the local [Heliograph scene editor](tools/heliograph/README.md) at [localhost:5180](http://localhost:5180/).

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
