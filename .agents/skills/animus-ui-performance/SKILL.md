---
name: animus-ui-performance
description: Make pages load fast and move smoothly. Use when something is slow, stutters, jumps while loading or drains the battery, or when a page has long lists, big pictures or constant motion.
---

# UI performance

Find out what's slow before you change anything. Record it in the browser with the processor slowed down, and write down when each thing on the first screen arrives. The fix is usually to do less. What reviews keep finding is in [craft.md](../animus-ui-polish/craft.md), under Motion and Loading.

**It's only faster if nothing got worse.** Whatever you move to the front pushes the rest back: loading one background sooner made the cards on the same page half a second later. So time the whole first screen again, on a phone and on a desktop, and show the user each number before and after, with the worse ones first. A page that lost something people could see is worse, however fast it is.

## Loading

- The biggest thing on the first screen is in the HTML, isn't lazy and has `fetchpriority="high"`. Give that to one thing, because it means nothing once everything has it.
- Something stands in for a big picture from the first paint. It's tiny and part of the page, so it doesn't hold up the picture.
- Code loads only where it can be used. A phone can't open a hover card, so it doesn't download one.
- Every picture has its size in the HTML and comes no bigger than it's shown.
- Preload only the fonts on the first screen.
- Whatever is the same for every visitor is made when the site is built.

## Moving

- `transform` and `opacity` are cheap. Large blurs, masks and shadows get redrawn on every frame, so keep them off what moves.
- Name the properties in a `transition`. `all` also animates the ones you didn't think of.
- Read every measurement first, then write every change. Mixing them makes the browser lay the page out again each time.
- Set a value that changes on every frame on the element that moves. On a parent, a CSS variable makes every child recalculate.
- Add `will-change` only after you've seen the first frame stutter. Each one holds memory.
- On a canvas, stop at two device pixels per CSS pixel. Beyond that nobody sees the difference, and it costs more than twice the work.

## Long lists

Try `content-visibility: auto` with `contain-intrinsic-size` first. The page can still be searched and linked into, which a list that only holds what's on screen can't do.
