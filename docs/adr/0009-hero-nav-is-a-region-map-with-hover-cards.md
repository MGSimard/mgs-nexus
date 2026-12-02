# The hero nav is a region map with hover cards

The landing page's section links are drawn as regions on a map, in the style of Marathon's map screen: mono labels on dark chips at fixed positions over a dot grid, joined by a dashed route in the accent color. Each region is a plain link wrapped in an `InfoCard`, the UI component built on ui-sdk's Hover Card. Pausing on a region, or focusing it with the keyboard, locks corner brackets onto it and opens a card positioned by ui-sdk, with an accent leader line pointing back at the region. Pressing the region follows the link, so a tap on a touch screen navigates and never opens the card.

The card's footer names what pressing the region does, with the input to press it: a left-click glyph, or an Enter key when the card was last reached by keyboard focus. A small script stamps `data-modality` on the card's root: `keyboard` on a `:focus-visible` focus inside it, `pointer` when a pointer enters it. Nothing clears it on blur, so a card left behind by Tab keeps its Enter glyph while it fades. A pure CSS switch on `:has(:focus-visible)` was tried first: it flips the instant focus leaves, and delaying the flip with a `display` transition can't work for the glyph coming back, since an element leaving `display: none` has no before-change style to delay from.

A region whose section isn't built yet is disabled: its `InfoCard` takes `disabled` and renders a toggleable ui-sdk Tooltip instead of a Hover Card, around a trigger marked `aria-disabled="true"` with no `href`, following ui-sdk's disabled-button pattern. It stays in the Tab order and opens on hover and focus like the others, and since there's no link to follow, a press or tap opens the card and a second press closes it. The tooltip describes its trigger, so a screen reader hears the card. The footer says "Disabled" instead of an input and an action. The tooltip marks only its content `data-open`, so the region's open style reads it from there.

## Considered Options

- **A vertical list (the previous nav)**: fastest to scan, but says nothing of the Marathon menus the rest of the page draws on.
- **A two-tier main menu with count chips and a sliding reticle**: the closest copy of the game's main menu, but its counts were invented numbers that would need real data or stay decoration.
- **Full-width numbered type bands** and **barcode bands with a decoding label**: louder, but they compete with the `MGSIMARD` heading for the column.
- **A hand-rolled map card**: the same look, with positioning, flipping, delays and dismissal written by hand. Hover Card ships all of it.
- **Regions as Tabs with a docked panel and an "Establish link" button**: pressing a region only selected it, and the link lived in the panel, so focus had to travel away from the region to navigate. Rejected for that detached focus.
- **One Deploy button opening a full-screen drop-zone Dialog**: hides every link behind a press, so a visitor can't see the sections at a glance.
- **A Popover that opens on hover and on press**: every device, touch included, could open the card, but a press could no longer navigate, so the link would move into the card and every visit would take two presses.
- **One shared card for all regions** (ui-sdk's "One Card for Many Links"): the card would slide between regions without closing, but its content would be filled in script from a payload instead of composed from server-rendered parts.
- **Reading the input from the card's `openchange` reason**: fires only when the card opens, so Tabbing onto a card already open from hover would keep the mouse glyph.

## Consequences

- Every region is reachable and pressable as an ordinary link; the card adds nothing the destination page doesn't have, since touch and screen reader users may never open it.
- A card with real actions of its own, like a weapon card's purchase buttons, can't be an `InfoCard`: it needs a Popover on a button, added when the first such card exists.
- Region positions are fixed percentages of the map, so they are kept at every width; on narrow portrait screens the map is inset and cards open below their region when there is room (ADR-0011).
- Card copy names each section by its meaning in `GLOSSARY.md`; **Logs** stays a region while it is reserved, and its card says so.
