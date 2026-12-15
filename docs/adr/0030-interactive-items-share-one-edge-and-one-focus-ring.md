# Interactive items share one edge and one focus ring

Every interactive item draws its resting edge and its keyboard focus ring from tokens in `global.css`, so the whole site has one of each. The edge is `--edge` (`1px solid var(--border)`), written as `border: var(--edge)`, or as `outline: var(--edge)` when a border would shift the content. The focus ring is the global `:focus-visible` rule, `outline: var(--focus-outline)` (`1px solid var(--focus-ring)`) at `outline-offset: var(--focus-offset)` (`2px`). A component doesn't set its own outline colour, width or offset. When the ring has to sit on a different element than the focused one, like a carousel dash's bar inside its wider button, it applies the same two tokens to that element. Before this, edges came from `--border`, `--line` and `currentColor`, and focus offsets ranged from −1px to 4px.

There are six exceptions:

- **The scroll area's viewport** keeps the ring inset at `-1px`. The viewport fills its cell, so a ring outside it would be clipped.
- **Map regions** (ADR-0009) show focus with corner brackets and an inverted label, not a ring. The brackets are the Map's way of marking a target.
- **Bookmarks' post cards and References' covers** (ADR-0035) have no resting edge. Their coloured fill already separates them from the page.
- **Images on a reference page** (ADR-0036) have no resting edge and keep the ring inset at `-1px`. They run to the sides of the page, where a ring outside them would be cut off.
- **The Tower and its panel** (ADR-0038) have no resting edge and draw the ring inset at `-4px`, because their items sit 2px apart and against the side of the window. On a light item the ring is `--background`, since the usual light ring wouldn't show.
- **The Menu's tiles** (ADR-0033) have no resting edge and draw the ring inset at `-4px`. Each tile is clipped to its own box for the wipe, so a ring outside it would be cut off.

## Consequences

- A new interactive item gets its edge from `--edge` and inherits the focus ring. Changing either token restyles every item at once.
- Hover and pressed states are still each component's own. This rule covers only the resting edge and the focus ring.
