# The hero nav is a region map with hover cards

The landing page's section links are drawn as regions on a map, in the style of Marathon's map screen: mono labels on dark chips at fixed positions over a dot grid, joined by a dashed route in Marathon green. Each region is a plain link wrapped in a ui-sdk Hover Card. Pausing on a region, or focusing it with the keyboard, locks corner brackets onto it and opens a card positioned by ui-sdk, with a green leader arrow pointing back at the region. Pressing the region follows the link.

## Considered Options

- **A vertical list (the previous nav)**: fastest to scan, but says nothing of the Marathon menus the rest of the page draws on.
- **A two-tier main menu with count chips and a sliding reticle**: the closest copy of the game's main menu, but its counts were invented numbers that would need real data or stay decoration.
- **Full-width numbered type bands** and **barcode bands with a decoding label**: louder, but they compete with the `MGSIMARD` heading for the column.
- **A hand-rolled map card**: the same look, with positioning, flipping, delays and dismissal written by hand. Hover Card ships all of it.
- **Regions as Tabs with a docked panel and an "Establish link" button**: pressing a region only selected it, and the link lived in the panel, so focus had to travel away from the region to navigate. Rejected for that detached focus.
- **One Deploy button opening a full-screen drop-zone Dialog**: hides every link behind a press, so a visitor can't see the sections at a glance.

## Consequences

- Every region is reachable and pressable as an ordinary link; the card adds nothing the destination page doesn't have, since touch and screen reader users may never open it.
- Region positions are fixed percentages of the map, so narrow or short viewports need their own placement when the page becomes responsive.
- Card copy names each section by its meaning in `GLOSSARY.md`; **Logs** stays a region while it is reserved, and its card says so.
