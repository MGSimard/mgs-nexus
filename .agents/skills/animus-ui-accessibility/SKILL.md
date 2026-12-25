---
name: animus-ui-accessibility
description: Make pages work with a keyboard, a screen reader, large text and reduced motion. Use when building anything people operate, or when the user asks about accessibility.
---

# UI accessibility

`AGENTS.md` names the standard the project follows. Start from the project's component library, because its parts already handle keys, focus and roles, and check what gets built around them. Focus and reduced-motion mistakes are in [craft.md](../animus-ui-polish/craft.md).

- **What can't be seen can't be reached.** Hide it with `visibility: hidden` or `inert`. Something faded out or moved off screen still gets focus.
- **The order in the HTML is the order on the screen.** Moving things with CSS leaves the keyboard and the screen reader on the old order.
- **A name says what the thing does**, and it includes the words shown on it, because people who control the page by voice say what they see.
- **Colour never carries the meaning alone.** Put the state in words as well, hidden if they'd be clutter.
- **What appears by itself gets announced**, such as a count of results, an error or "Saved". The live region has to be on the page before the text goes in, or nothing is read out.
- **Text can double in size** and zoom stays on. Boxes grow with their text.
- **Anything with a time limit pauses** while the tab is hidden.
- **A whole card isn't one long link.** A screen reader reads all of it out as the link's name. Put the link on the title and stretch it over the card.

To find what's wrong, put the mouse away. Reach, open, use and close everything with the keyboard, then read the page's accessibility tree and check that each name makes sense on its own.
