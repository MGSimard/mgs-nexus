# Logs design handoff

Keep the base headless until MGSimard starts each prototype pass. Keep the Tower and the site's visual language. See [ADR-0044](adr/0044-a-log-opens-in-its-archive.md) for navigation and [the glossary](../GLOSSARY.md#content) for the Log fields.

## Foundation

Add a Log as `src/content/logs/<slug>/index.md`. Use a short lowercase folder name with hyphens and keep it stable after publishing. The Markdown body follows the frontmatter.

```md
---
title: Lorem ipsum
description: Dolor sit amet.
published: 2026-12-14
draft: true
---

Lorem ipsum dolor sit amet.
```

Remove `draft: true` to publish. Supply `updated` when revising a Log. Both dates accept an ISO date or a timestamp such as `2026-12-14T14:30:00-05:00`. Dates display in UTC. Same-day ties sort by slug. Set `hero` to a relative image path such as `./cover.webp` when needed.

Visit `/logs` in development for the Lorem ipsum archive. The fixtures in `src/content/logs/fixtures/` never enter the public feed, index or archive. Drafts are excluded in both environments. The static build generates the search files under `/log-search/` and the feed at `/logs/rss.xml`.

Use an Astro content collection with Markdown and local images. Give each Log a stable folder under `src/content/logs/`. Start with one chronological list without year groups, tags or categories.

Use development-only Lorem ipsum fixtures of varying lengths. Keep the public archive empty until the first real Log is published. Include an empty state in the archive prototype.

Keep Astro's Sätteri pipeline and its built-in Shiki highlighting for fenced code. The default theme is `github-dark`. Try language labels and a copy action during prototyping.

Open inline images individually for inspection. Closing returns to the same reading position. Omit gallery navigation, including swipe gestures between images.

Publication and update dates may include a time and UTC offset. Use the publication time to order same-day Logs when supplied. Use an explicit draft flag for unpublished writing. Omit scheduling, comments, reactions and view counts.

An optional hero image heads the Log and doubles as its social preview. Otherwise inherit the site's default preview when available. Site-wide artwork and manifest work come later.

Publish full Logs at `/logs/rss.xml` with [Astro's RSS package](https://docs.astro.build/en/recipes/rss/). Include feed discovery metadata. Use permanent Log URLs and absolute links and image URLs in the feed. Exclude drafts and reader controls.

Use Pagefind's JavaScript API to search published titles, descriptions and bodies. Exclude the repeated archive and Tower from the index. Show results in the archive itself. Keep the open Log and its reading position intact throughout a search, including when there are no matches.

Give body headings fragment links. Reveal the link icon on heading hover and keyboard focus. Keep it visible when the primary input cannot hover or has a coarse pointer.

At the end of each Log, link to the adjacent older and newer published Logs in publication order. Omit a direction when there is no neighbor.

## Manual prototype passes

1. Try the archive alongside a short Log and a long one with wide images and code. Start with a 42rem maximum width so the reader stays the same width when fonts load. The local references in `docs/references/_working/logs/` include the Cyberpunk mailbox (09), Control case files (13) and Subnautica databank (14).
2. Compare search above the list with a Tower control that reveals search in the archive. Try matched excerpts for body-only hits.
3. Consider a focused reading mode that temporarily hides the archive. Evaluate whether the extra space helps images and code enough to justify a control.
4. Explore narrow screens, including an archive sheet. Decide how to move between the list and the open Log while keeping the reader's place.
5. Try the reader with and without a hero image and style the older and newer links. Optionally try a reading-time estimate to see whether it adds anything beyond the scrollbar. Leave it out of the base.
