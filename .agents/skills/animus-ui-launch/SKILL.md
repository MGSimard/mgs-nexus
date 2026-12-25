---
name: animus-ui-launch
description: Go over the whole site before it goes public, fix what's broken and list what's left. Use before a launch, a release or a demo, or when the user asks what's left to ship.
---

# UI launch

The question is what would go wrong in the first hour. Matters of taste wait until after.

1. **Arrive as a stranger.** With nothing saved in the browser, open every page, follow every link and finish everything a visitor can start.
2. **Review it.** Run `animus-ui-review` on the whole site.
3. **Look for leftovers:** placeholder text, made-up quotes or numbers, prototype and test pages anyone can open, debug output, and keys or local addresses in what's sent to the browser.
4. **Check what others see.** Every page has its own title and description, and a preview picture that loads from the real address. The sitemap lists the real pages and only those. Anything dated has a feed. A wrong address leads somewhere useful. The words are in the HTML before any script runs.
5. **Fix what's plainly broken**, with the smallest edit. Ask before you remove something that could be there on purpose. When words or a picture are missing, ask for them, because made-up ones are worse than a gap.

Open the report with whether it's ready. Then list what you fixed, what needs the user's decision, and what you couldn't check.
