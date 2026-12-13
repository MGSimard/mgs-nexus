## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues (MGSimard/mgs-nexus) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Testing

Test rules take priority over the `tdd` skill; load `mgs-testing-conventions` before writing, changing, reviewing or pruning a test. See `docs/agents/testing.md`.

## Safari keyboard focus

Safari reaches links with Option+Tab, not Tab. Keep links' native focus order (ADR-0015).

## Checks are the user's job

Make the edit and hand it back right away. Never run tests, lint, types, format, builds or break-the-code proofs, and never trigger, watch or wait on CI, unless the user asks for that check in their current message.

- Commits and pushes run hooks and CI, so do them only when the user asks. A request to commit, push or merge covers the hooks and CI it sets off, not extra runs before or after.
- When something is broken, read the code and git history for the cause first. Fix the cause with the smallest edit, not with new scripts or config.

This takes priority over every skill and doc that calls for checks or tests, including `docs/agents/testing.md`.

## Maratype

Maratype (`--font-display`) is only for the MGSIMARD wordmark: the landing hero and the Menu's title. Never use it anywhere else (ADR-0021).

## Counts

Show a number only when it answers a question the reader has at that moment: "14 of 57" while a filter is on, or a position in a sequence. Headers, navs, tabs, tiles and tags show their names alone (ADR-0037).

## Code comments

Code carries no comments. Record a non-obvious decision as an ADR in `docs/adr/`; for a workaround, fix it or file an issue. `pnpm lint` enforces this (ADR-0004).

## Astro Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Astro Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Scoped and global styles](https://docs.astro.build/en/guides/styling/)

## ui-sdk

ui-sdk first: before planning, specifying, building or testing any interactive element (a component, nav, tab, link, control or popup), load the ui-sdk skill, read `node_modules/@ui-sdk/web/docs/llms.txt`, then the page of the closest ui-sdk component. Plan, build and test only what that page leaves to us, usually content and styling; its keyboard, focus, ARIA and link behavior are ui-sdk's. To build a new component, also search `node_modules/@ui-sdk/web/docs/core.md` by heading, and read `rendering.md` next to it.

- Register tags by importing a component's entry (e.g. `import "@ui-sdk/web/dialog"`) inside a `<script>` in the Astro component that uses it. The root `@ui-sdk/web` entry registers nothing.
- Inside a ui-sdk part that wraps its own `<button>` (a trigger, Close, Carousel's Previous, Next and Play Toggle), render `<Button bare>`, so each element is bound by one part (ADR-0024).
- The default stylesheet (`@ui-sdk/core/web.css`) is intentionally not used; style components with hand-written CSS via their `data-*` state attributes. Cascade layer order: ADR-0002.
