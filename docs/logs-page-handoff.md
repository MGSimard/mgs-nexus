# Logs design handoff

See [the intent](intent/logs.md) for what the section is for and [the glossary](../GLOSSARY.md#content) for the Log fields.

## Adding a Log

Add a Log as `src/content/logs/<slug>/index.md`, with its images in the same folder. Use a short lowercase folder name with hyphens and keep it stable after publishing. The Markdown body follows the frontmatter.

```md
---
title: Lorem ipsum
description: Dolor sit amet.
published: 2026-12-14
draft: true
---

Lorem ipsum dolor sit amet.
```

Remove `draft: true` to publish. Drafts are left out in development too. Supply `updated` when revising a Log. Both dates accept an ISO date or a timestamp such as `2026-12-14T14:30:00-05:00`, and display in UTC. Same-day Logs sort by time when they have one, and ties sort by slug. Set `hero` to a relative image path such as `./cover.webp` when needed. It heads the Log and doubles as its social preview. Without one, the Log uses the site's default preview.

Keep the public archive empty until the first real Log. To try a change, use Lorem ipsum Logs of varying lengths and keep them out of commits.

## How it works

- `/logs` opens the latest published Log, and shows its empty state until there is one. The archive is one chronological list.
- The archive, its search and the open Log's chapters are in the Tower's panel, closed until asked for, so the text has the page to itself.
- The text is `42rem` wide at most, so it stays the same width when fonts load.
- Search uses Pagefind's JavaScript API on titles, descriptions and bodies, from an index the build writes to `/log-search/`. Results show in the archive itself, and the open Log and its reading position stay as they are.
- Body headings have fragment links. The link icon shows on hover and keyboard focus, and always when the primary input can't hover or is coarse.
- Inline images open one at a time, and closing returns to the same reading position.
- Each Log ends with links to the older and newer Logs.
- `/logs/rss.xml` carries full published Logs, with permanent Log URLs and absolute links and image URLs.
- Code blocks use Astro's Sätteri pipeline and its built-in Shiki highlighting, in the default `github-dark` theme.
