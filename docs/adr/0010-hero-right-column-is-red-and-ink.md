# The hero's right column is red and ink

The landing page's right column takes its palette from Marathon's Arachne faction: an `--accent` red ground, near-black ink (`oklch(0.11 0.012 27)`) for the type, the hazard slashes and the frames, and the planet printed onto the red. The planet image is unchanged. `grayscale(1) brightness(1.75) contrast(1.5)` with `mix-blend-mode: multiply` turns it into a dark print whose stripes take the ground's red. The year and roles sit at the bottom of the column, level with the current-role line on the left, where the planet curves away and covers less of the year.

The left column, the wordmark and the type are unchanged.

## Considered Options

- **Red on Marathon green (the previous column)**: the strongest contrast on the page, but it reads as Marathon in general rather than Arachne.
- **Red and ink with the text centred**: "2026" crosses the planet's widest part, so the end of the year blends into it.
- **Loom**, full-screen WebGL silk with the sections hanging from a cable: loses the photo, planet and split, and needs an always-on canvas.
- **Sigil**, a flat red emblem whose eight letters stand on eight legs: vertical labels read slower and an open card covers its neighbours.
- **Bound**, this palette with a web across both columns and Geist Serif type: the busiest version, and it drops the Maratype wordmark.
- **Eclipse**, the planet in a red ring with a radial nav: no photo, and an open card can cover the next section.
- **Contract**, a game-menu panel of section rows: feels like an app, and drops the region map of ADR-0009.
- **Dither**, the photo as a full-screen two-color pixel print: no planet, and the region labels are hard to read.

## Consequences

- The page has one color family and no green, so the two columns are told apart by value and by photo against flat color.
- The end of the "6" touches a dark plate on the planet's edge at some widths.
- The year and roles keep Alloy Sans, although the reference frames set theirs in a normal-width neo-grotesque.
