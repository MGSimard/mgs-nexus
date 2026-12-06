# The selected shell is a red duotone

On the work tab, the selected shell prints its thumbnail onto the `--accent` red: the image takes `grayscale(1) contrast(1.15) brightness(1.1)` with `mix-blend-mode: multiply` over an `--accent` ground, inside a 2px `--accent` border with a `--background` check in an `--accent` square at the top right. Unselected shells keep their full-color thumbnails and a 1px `--border` edge. The selection changes without motion, because arrow keys move it.

It uses the same red print as the hero's planet (ADR-0010), so the selected shell matches the page's red slabs.

## Considered Options

- **Lock-on**: the thumbnail stays in full color inside red corner brackets. The quietest option, but the brackets nearly vanish on a red thumbnail.
- **Blackout**: every other shell drops to dim grayscale while the selected one keeps its color, a red border and a corner notch. The selected shell is the easiest to spot, but the roster loses its color for good and can't be scanned by it.
- **Tagged**: a red outline, a hazard-stripe corner flag and a `// TITLE` band across the bottom. It matches the reference's labels, but it is the noisiest, covers the bottom of the thumbnail and truncates long titles.

## Consequences

- The selected shell shows its project in red rather than in its own colors. The viewer beside it shows the full-color hero.
