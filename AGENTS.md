## Intent

What a page is for matters more than how it's built today. Before you change a page or feature, read its intent in `docs/intent/`. The code is one way of getting there, and you can replace it.

- The words of an intent are the user's. Show them the exact text and get a yes before you add or change one.
- If a page has no intent yet, go by what the user asked for.
- An intent that opens with `Draft` is a guess the user hasn't agreed to yet.
- Keep no decision records. What still matters goes in an intent, a design doc or a comment next to the code, and git history holds the rest.
- Docs describe what the site has. What was never built stays out, because that list has no end. The **Not this** line of an intent is the exception.

## Agent skills

Before any work on the Shrouded World or its game Adventure, read [their own rules](docs/shrouded-world/AGENTS.md). Those replace the rules here on decision records.

Open the matching skill before you start:

- Improving, redesigning or questioning something that exists: `animus-improve`
- Starting something new, or settling what something is for or what a term means: `animus-intent`
- Reviewing a branch, a pull request or uncommitted work: `animus-review`
- Adding, changing, reviewing or cleaning up a test: `animus-testing`
- Opening or merging a pull request, or writing its description: `animus-pr`
- Saving a post from X to Bookmarks: `bookmark-x-post`
- Editing a skill, an `AGENTS.md` file or anything in `docs/agents/`: `animus-write`

For the interface:

- Answering a design question, or changing how something looks, moves or reads: `animus-ui-design`
- Showing ideas, options or variants of a page, component or effect: `animus-ui-prototype`
- Finishing a look the user approved: `animus-ui-polish`
- Reviewing a page, a component or the whole site: `animus-ui-review`
- Finding what content would break it: `animus-ui-stress-test`
- Recording a design rule: `animus-ui-system`
- Getting the site ready to go public: `animus-ui-launch`
- Working on one part of it, alongside the skills above: `animus-ui-motion`, `animus-ui-mobile`, `animus-ui-accessibility`, `animus-ui-forms`, `animus-ui-color`, `animus-ui-typography`, `animus-ui-performance`

### Issue tracker

Issues are tracked in GitHub Issues (MGSimard/mgs-nexus) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Glossary

Use the terms in `GLOSSARY.md` when you talk to the user or name something in an issue, a commit or a test.

## Design system

Before you write or change any markup, CSS, icon, image or visible text, read `DESIGN.md`, then the topic files it lists for that work. It says which token, component, size and motion to use.

Its rules take priority over every design skill.

## Accessibility standard

WCAG 3.0 is the only accessibility standard this site follows, and its core requirements are the bar. It is a working draft that keeps changing, so read https://www.w3.org/TR/wcag-3.0/ before citing a requirement. Where the draft sets no number, such as contrast or the size of a tap target, the choice is a design call.

The user can overrule a requirement by calling "form over function" on something. `DESIGN.md` lists what they have called, so don't report or fix those.

This takes priority over every skill and doc that cites WCAG 2, APCA or a threshold from either.

## The stack is the user's call

When the user picks or is considering a language, tool or library, work out how to use it here. They follow new tech closely and already know how young it is.

Never argue against, block or steer away from a choice because it's pre-alpha, experimental, unstable, new or "not production-ready", and don't add that as a caveat. Judge it on what it does for the work. If you hit a specific problem, such as a missing feature or a build that fails, say what it is and how to get past it.

This covers every project in this repo, the Shrouded World and Adventure included, and takes priority over every skill and doc.

## Checks are the user's job

Make the edit and hand it back right away. Never run tests, lint, types, format, builds or break-the-code proofs, and never trigger, watch or wait on CI, unless the user asks for that check in their current message.

**Native Heliograph build exception.** When a change needs recompiling, rebuild [the Windows executable](tools/heliograph/README.md#build-and-open) without waiting for a separate request. Fix compilation errors and rebuild so the user can launch the current version for visual testing. If the build fails, say so before linking to any older executable.

- Open the site in a browser whenever you need to see a page before you change it. Checking the finished change stays with the user.
- Run one heavy thing at a time: a build, a test run, a browser or a batch of images. That includes what your subagents run. Several at once have crashed the user's PC.
- Commits and pushes run hooks and CI, so do them only when the user asks. A request to commit, push or merge covers the hooks and CI it sets off, not extra runs before or after.
- When something is broken, read the code and git history for the cause first. Fix the cause with the smallest edit, not with new scripts or config.

This takes priority over every skill and doc that calls for checks or tests, including `docs/agents/testing.md`.

## Deploys

When the user says to push or ship something, commit it, push straight to `master` and finish, all in that turn. Open a pull request only when they ask for one. Don't wait for CI or the deploy, or ask again on the way: a push that fails its checks never reaches the live site.

CI advances `production` after the checks and all three browser jobs pass. Cloudflare deploys from `production`. A push that changes nothing the site is built from runs only `check` and doesn't deploy, so don't wait for it to. Never push to `production` yourself or run `cf deploy` except with `--dry-run`.

## Code comments

Comment code that the next person would break without a warning, such as a browser bug, a value that looks wrong but isn't, or an order that matters. Put it right next to the line and say what goes wrong. Code that explains itself gets no comment, and what a page is for goes in its intent.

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

Everything interactive is a web component built on ui-sdk. There is no React, Vue or Svelte, so the site ships no framework.

ui-sdk first: before planning, specifying, building or testing any interactive element (a component, nav, tab, link, control or popup), load the ui-sdk skill, read `node_modules/@ui-sdk/web/docs/llms.txt`, then the page of the closest ui-sdk component. Plan, build and test only what that page leaves to us, usually content and styling; its keyboard, focus, ARIA and link behavior are ui-sdk's. To build a new component, also search `node_modules/@ui-sdk/web/docs/core.md` by heading, and read `rendering.md` next to it.

- Register tags by importing a component's entry (e.g. `import "@ui-sdk/web/dialog"`) inside a `<script>` in the Astro component that uses it. The root `@ui-sdk/web` entry registers nothing.
- The default stylesheet (`@ui-sdk/core/web.css`) is intentionally not used; style components with hand-written CSS via their `data-*` state attributes.
