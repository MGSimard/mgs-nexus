# Testing

The rules every test follows.

Rules a machine can check are enforced by the `mgs-testing` Oxlint plugin in `scripts/lint-tests/` (`pnpm lint`). The rest take judgment and are applied by the `animus-testing` skill whenever a test is written, changed, reviewed or pruned.

## 1. Pick the layer by what the behavior needs

- **Vitest (node)**: logic in `scripts/` and `src/lib/`. Test files sit next to their source as `*.test.ts`. The testing rules themselves (`scripts/lint-tests/`, `scripts/check-rule-changes.ts`) have no tests, because the site doesn't depend on them.
- **Vitest + Container API**: output of an `.astro` component or page that depends on its inputs (props, slots, request URL), as a table over those inputs. Render with `renderToString`; pass `partial: false` for a full page.
- **Playwright against the built site**: anything that needs the shipped bundle or a browser (interaction, ui-sdk components, focus, keyboard, build-time URL rewriting, accessibility). Specs live in `e2e/` as `*.spec.ts` and run against `astro preview`.

Behavior that changes with inputs no page exercises goes to the Container layer; behavior that needs the bundle or a browser goes to Playwright. When both could hold a test, use Playwright: the Container API is experimental and may change in a minor release. Behavior that needs neither is already covered by the page it renders on.

Vitest Browser Mode isn't used. It would mount a component without the bundled `<script>` that registers ui-sdk, so the test would have to register it, and would still pass if the component lost its script.

## 2. Tie a test to behavior

A test protects behavior a user or caller can see, and fails only when that behavior breaks. A refactor that keeps the behavior keeps the test green.

Assert what callers see: rendered output, return values, exit codes, what the user finds on the page. Expected values come from an independent source (a literal, a worked example, the spec), never from the same logic as the code. The browser, Astro, ui-sdk, a library and the type system are already tested by their authors.

## 3. One test per behavior

One test owns each behavior. Overlapping tests are merged into the strongest one. A second test at another layer needs a risk the first can't catch.

## 4. Mocks

A mock never supplies the result the test asserts, and the module under test is real. Only saving a Snapshot makes network calls. Its tests fake what lies outside our code, `fetch` and `ffmpeg`, and keep everything inside it real: requests, parsing, image conversion and files. A new feature that calls out is faked at the same place.

Lint: `mgs-testing/no-mocking-subject`.

## 5. Flaky tests

Await the operation or a signal it emits: a returned promise, an event, a Playwright web-first assertion (`await expect(locator).toBeVisible()`). Fixed sleeps, retries, raised timeouts and skipped tests hide flakes, so they never ship. A test that fails while the site works is deleted, and the reason written in the PR description. Repairing it costs a full run per try, and changing the site to please it is never the answer. Only a good test (rule 12) is worth the repair.

`globalTimeout` in `playwright.config.ts` caps a whole CI run and is not a per-test timeout.

Lint: `mgs-testing/no-fixed-sleep`, `mgs-testing/no-unsignaled-poll`, `mgs-testing/no-flake-masking`, `vitest/no-disabled-tests`, `vitest/no-focused-tests`.

## 6. Production code serves production

Production code exports only what production uses. Test through the real entry point and delete any seam that exists only for tests, together with the tests that used it.

Lint: `mgs-testing/no-test-seams` (by name; a seam with an ordinary name is caught in review).

## 7. Prove the test can fail

A new or kept test is shown to fail when the code breaks: break the code once and watch it fail, or, for a bug fix, watch it fail before the fix and pass after.

## 8. Tests guard behavior, not files

Tests that assert removed code stays gone, that a file exists, or what source text contains are deleted. A structural rule belongs in lint.

The CLI tests in `scripts/` are the one place a test touches files: `scripts/fixture.ts` builds a throwaway repo, runs the CLI in it, and reads back what the CLI wrote. That is the CLI's behavior, so the reads stay inside the fixture.

Lint: `mgs-testing/no-source-inspection`.

## 9. Test at the highest boundary that still fails clearly

Prefer the rendered page or component over a helper on its own. In Playwright, find things the way a user does: `getByRole`, `getByLabel`, `getByText`. ui-sdk renders in light DOM, so its parts are found the same way. Tiny unit tests that mirror the implementation are removed.

## 10. Every engine

Playwright runs every spec on Chromium, Firefox and WebKit, because their layout, events, focus and CSS differ, and a fix for one engine is checked on all three. A test that reads only the HTML, which is the same in every engine, is tagged `@one-engine` and runs in Chromium alone: the axe checks (rule 11) and the canonical URLs.

Native browser UI (Safari's own tooltip on truncated text, autofill, scrollbars) is outside the page, so no test can see it. A fix for it ships as the CSS workaround with a comment saying why, and is checked by hand in the real browser.

## 11. Accessibility

`e2e/pages.spec.ts` runs the axe WCAG 2.1 A/AA checks in Chromium only (rule 10). They leave out colour contrast, which is a design call checked by eye. They run on the 404 page and on a sample of the sitemap: every page that shows a route shape, a template or a variant that no page before it does (for a Dossier: its captures and viewer, WIP mark, Launch, Source, write-up and Abilities). The sample is read from the sitemap and the built pages, so a new page or route is covered by being in the sitemap; a template that gains a variant adds it to the spec's variant reading in the same change. Content that differs per entry, such as a write-up's links and headings, is checked when the site builds. Automated checks find only part of the problems, so keyboard and screen-reader behavior still gets a manual pass.

## 12. Pruning is part of the work

Deleting tests is a deliverable, not a side effect. When an area changes, read its code, name its behaviors, keep the strongest test for each and delete the rest. Never delete the only test guarding a behavior, unless it's flaky (rule 5).

A good test has caught a real bug. When one does, add a comment above it that starts with `Good test:` and names the bug. It has proved its worth, so pruning leaves it in.

## 13. Local checks and CI

Commit hooks check staged files, documentation, types and unit tests. A push to `master` runs CI, including all three browsers when something the site is built from changed. For a targeted local check when requested, use the relevant command below.

```sh
pnpm lint
pnpm exec vitest related --run <changed files>
pnpm build && pnpm test:e2e
```

The last line is for changes to pages, components, styles or scripts that run in the browser.

## 14. Rules are enforced by machine where possible

Lint, hooks and CI enforce what a machine can check. The skill covers what takes judgment, and its work is checked by a reviewer other than the author, against this guide, with the author's evidence (what each test guards and the break that proved it).

A change keeps the rules that judge it fixed. Editing this guide, the testing skill, the lint plugins, the lint configs or the CI workflows goes in its own commit. For each commit on the first-parent path of a push, CI runs the previous commit’s copy of `scripts/check-rule-changes.ts`. A single push can include both kinds of commits.

## Sources

- Addy Osmani, [_How the Claude Code team thinks about verification_](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/) (2026-11-16, [thread](https://x.com/addyosmani/status/2122590683055993308))
- Interfere, [_landmines_](https://github.com/interfere-inc/landmines/blob/main/README.md) (Oxlint rules), README
- Vincent Koc, [_Making CI faster and 95% cheaper_](https://vincent.build/openclaw-ci-cost-reduction/) (2026-11-17)
- `prune-tests` skill (no public link; the skill text was shared directly)
- `test-audit` skill from the OpenClaw repository (no public link; the skill text was shared directly)
- [Astro testing guide](https://docs.astro.build/en/guides/testing/) and [Container API reference](https://docs.astro.build/en/reference/container-reference/)
- Playwright [best practices](https://playwright.dev/docs/best-practices), [locators](https://playwright.dev/docs/locators), [CI](https://playwright.dev/docs/ci) and [accessibility testing](https://playwright.dev/docs/accessibility-testing)
