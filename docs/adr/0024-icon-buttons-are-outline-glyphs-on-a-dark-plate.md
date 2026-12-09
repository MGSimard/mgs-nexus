---
status: superseded in part by ADR-0029 (glyph style, plate and hit area); the `label` and `bare` rules stand
---

# Icon buttons are outline glyphs on a dark plate

A button that holds only an icon is Button's `icon` Variant. Its plate copies the icon buttons in Marathon's bottom bar: 3.5rem × 2.125rem (close to the bar's 1.6:1 shape), a 0.25rem radius, an icon in `--gray-78` on `--gray-24`, flipping to `--gray-19` on `--gray-69` on hover and focus. The hit area is the plate itself, with no invisible extension, as on the site's other buttons. It has one tone and no current State.

Its glyphs live in `src/lib/ui-icons.ts`. They are hollow outlines on a 16-unit grid, sized `1em` so they follow the surrounding font size, which the `icon` Variant sets to 1.25rem (20px): 1-unit strokes (1.25px at that size), round joins, no fills, coloured by `currentColor`, after the Vault sidebar's icons. Previous and Next are outlined block arrows. Play is an outlined triangle and Pause two hollow bars. Expand, which opens the Dossier's full-size viewer, is four outlined corner blocks, and Close an outlined X.

The name is required: `label` becomes the button's `aria-label`. A button whose name changes with its state, like the carousel's play toggle, leaves `label` out. It stacks one icon per state in the same grid cell, each with its own visually hidden text, and hides the inactive one with `visibility: hidden`, which also drops it from the accessible name.

Inside a ui-sdk part that wraps its own `<button>`, such as Carousel's Previous, Next and Play Toggle, Button takes `bare`. It then renders the styled element without `<ui-button>`. ui-sdk's parts bind the first button they wrap and write their own `data-slot`, ARIA and listeners to it, and its web-components guide says not to let two of them bind the same native element. Nested, `<ui-button>` and `<ui-carousel-next>` both bind the one button: paging still works, but the button ends up with `data-slot="carousel-next"` and Button's `data-slot="button"` is lost. One part per element keeps each component's state attributes its own.

Chosen from an /emil-prototype run on the dossier's carousel.

## Considered Options

- **`<ui-button>` inside the part**: works today, but two components bind one element and overwrite each other's `data-slot`.
- **A separate icon-button component**: its own markup without `<ui-button>`. Rejected for one Button whose Variants include `icon`, as shadcn does with `size="icon"`.

- **Current**: Unicode ← → ▶ ❚❚ on a 44px `--gray-30` square. Font glyphs with uneven weights, drawn to no grid.
- **Pixel**: solid glyphs built from 2- and 3-unit blocks, like the bottom bar's chat and cog. Closest to the bar, but the stair-stepped edges soften at fractional zoom.
- **Chevron**: 1.5-unit strokes with a double-chevron head, after the RUN button. Closest to the hairline Abilities (ADR-0018), but the lightest, and thin on the light hover plate.
- **Solid**: smooth filled triangles and carets. Familiar media controls, but generic, and carets read as dropdowns.

## Consequences

- A new icon is drawn to the same grid and stroke and added to `ui-icons.ts` before a button can use it.
- An icon's size never comes from fixed pixel `width` and `height` on the `<svg>`. It is `1em`, and a different size is a `font-size` on the parent.
- Ability icons (ADR-0018) stay hairline at 32px. The two sets differ on purpose: one labels content, the other is a control.
