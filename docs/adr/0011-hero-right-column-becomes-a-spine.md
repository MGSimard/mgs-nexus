# The hero's right column becomes a spine on narrow upright screens

On portrait screens below 48rem (`(width < 48rem) and (orientation: portrait)`) the landing page keeps its two columns, and the red column shrinks to a 4.5rem strip, sticky and one small viewport tall. The year and roles run up it bottom to top, with the year at the foot, the roles at the head, and a small planet between them. The region map keeps its positions but loses its full-bleed margin, so "schema" stays clear of the screen edge. The wordmark scales with the screen width, and region links get a larger hit area.

Info cards ask ui-sdk for `side="bottom"` there instead of `right`, since a phone has no room beside a region. Everything else about placement is ui-sdk's: it flips a card to the other side when there isn't room and shifts it to stay on screen, so Schema's card, near the foot of the map, opens above.

Every other screen keeps the split, including a phone held sideways, unchanged except that the year scales with its column: `min(2.75rem, (100cqw - 2rem) / 9.9)`, where 9.9 is the width of "2026" in ems of `#type` plus a margin. It used to overflow from about 900px down.

## Considered Options

- **Stack**, the red column as a tall section below the map: keeps the poster, but the year and roles need a scroll.
- **Band**, a short red strip along the bottom: one screen, but the planet is mostly hidden and the roles drop to about 9px on the smallest phone.
- **The spine on every screen below 48rem**: on a short sideways phone the roles fell to about 7px, and Stack's card, too tall for the room above or below its region, was cut off.
- **Manifest**, a list with visible descriptions above a red block: drops the region map on phones.

## Consequences

- The year and roles read sideways on phones.
- An open info card can overlap the spine.
- A phone held sideways scrolls a little and keeps the smaller region hit areas.
- A narrow desktop window that is wider than it is tall also gets the split.
- The current-role line stays at 40% white outside the spine layout by choice, below the 4.5:1 contrast minimum. The accessibility scan leaves contrast to design review (ADR-0026) and checks it under every other rule. In the spine layout it is brighter.
