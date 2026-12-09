# The Header's menu zooms the page into a live feed

The Header holds the home link and a Menu button, at every width; it no longer shows a tab per section. The Menu is a ui-sdk Dialog. Opening it shrinks the whole page to 30% into the top-right corner, where it keeps running as a live feed under a `LIVE FEED` caption naming the current section. A 2×2 grid of section tiles fills the rest of the screen. Each tile shows its sector code, name, summary and a status bar, red on the current section. A section with a page to show prints a greyscale crop of that page's art behind its tile: Work uses the latest web project's hero. A section with nothing to show yet reads `No signal`. Pressing the shrunken page, Escape or Close zooms it back.

The page zooms in 560ms on `cubic-bezier(0.32, 0.72, 0, 1)` and back in 340ms on `--ease-out-quart`. The tiles wipe in from the left, 60ms apart. Reduced motion drops all of it.

The page is scaled through a wrapper around the Header and the page content. A scaled element becomes the containing block of its `position: fixed` descendants, so on a scrolled Dossier the Header and the WIP mark would jump to the top of the document. While the Menu is open the wrapper is held as a fixed, viewport-sized box, and an inner box keeps the scroll offset. The fixed descendants then stay where they were, because the box they position against is the viewport-sized wrapper, not the scrolled inner box. When the zoom back finishes, the wrapper is released and the window is scrolled back to where it was.

Chosen from an /emil-prototype run on the site nav, after Marathon's faction screens.

## Considered Options

The first round compared five zooms:

- **Recede**: the page sinks to 58% in the centre, with the title above it and four section cards below. The calmest, but the bands above and below it are tight on short screens.
- **Rail**: the page shoves right to 70% and a slanted rail slides in from the left, after the Marathon-style mock that started the run. The tilted labels are harder to read and crowd a phone.
- **Tilt**: the page swings back in 3D like a monitor, beside giant stacked section names. The loudest moment, but a 3D transform on the whole page is the heaviest to render, and its hit area only approximates the tilted page.
- **Feed**: the page becomes a live thumbnail and the sections take the screen. Chosen.
- **Letterbox**: the page barely shrinks while film bands close in, holding a one-line nav. The quickest, but it hardly reads as a zoom.

A second round kept Feed and compared what fills the tiles:

- **Type**: no art, only the labels. The plainest.
- **Emblem**: one large line mark per section. Only as good as the marks, which would need drawing.
- **Numeral**: a huge outlined sector number per tile. Strong and free, but the numbers carry no meaning.
- **Capture**: the section's own art. Chosen.

Screenshots of each section rendered at build time were rejected for the tile art. They mean running a browser during the build, and the site's grain and scanlines blur into grey at tile size.

## Consequences

- A new section gets a tile, and art when it has a page worth showing. Until then it reads `No signal`.
- A page that uses `position: fixed` still works under the zoom, as long as it renders inside the page wrapper.
- The capture art is lazy, so it loads the first time the Menu opens, not with the page.
- Maratype (ADR-0021) sets the Menu's title at every width now, not only on narrow screens.
