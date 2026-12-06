# Ability icons are hairline outlines

The dossier's ability icons are open monoline outlines in the manner of Marathon's ability glyphs: a 32-unit grid, 2-unit strokes, square caps, no fills, coloured by `currentColor`. A dashed run marks a path or a hidden line. They live in `src/lib/ability-icons.ts`, keyed by the Ability's name, and render at 32px so the strokes land on whole pixels. The `work` schema accepts only Ability names that have an icon.

Chosen from four directions drawn side by side for Level Design, Environmental Art, Scripting, 3D Modeling and Graphic Design (since renamed Design). Hairline sits quietest beside the mono labels, and the dossier already carries the hero art and the actions.

## Considered Options

- **Solid**: filled silhouettes with cut-out detail. Strongest on busy art, but the heaviest thing in the list, and the cut-outs close up below about 24px.
- **Signal**: shapes built from dashes, dots, bars and vertex markers. The most character, but busy at small sizes, and the wireframe cube's dotted hidden edges crowd.
- **Chassis**: each glyph inside one shared bracket frame. Reads as a system, but the frame repeats more than the glyph changes, and the glyph inside is too small for detail.

## Consequences

- A new icon is drawn to the same grid and stroke, inside the 3–29 box, and added to `ability-icons.ts` under the Ability's exact name, before any project can use the name.
