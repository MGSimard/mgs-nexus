# The scroll area keeps its bar in a gutter

The ScrollArea draws a full, bordered scrollbar track inside its own box. When the content overflows, the content gets `--scroll-gutter` (`1.75rem`) of inline-end padding so the bar never covers it. The padding hangs off `[data-overflow-y]`, which ui-sdk sets once the component has upgraded. Content that fits keeps its full width.

The bar and its gutter sit on the inline end. `bar="start"` moves both to the other side, for a list against the Tower (ADR-0038). It needs `!important`, since ui-sdk positions the bar with inline styles. On that side the gutter is always reserved. The Work roster's tiles are square, so a gutter that came and went changed the list's height: with it the list fitted and lost the bar, without it the list overflowed and got the bar back, every frame. Below `52rem` the page scrolls instead of the roster, so it drops the gutter there.

The viewport hides the browser's own scrollbar in CSS (`scrollbar-width: none`, and `::-webkit-scrollbar` for older WebKit). ui-sdk hides it too, but only once the component upgrades, so without our rule the first paint showed the native scrollbar and then swapped it for ours (#29).

## Considered options

These were compared on the Game roster in a throwaway picker:

- **Always reserve the gutter.** Nothing shifts on load, but every scroll area that doesn't scroll would carry an empty 28px strip.
- **Bar outside the content.** The content stays full width, lined up with the controls above it, and the bar is moved into the column's outer padding with `translate`, since ui-sdk positions it with inline styles. It leaves 4px between the bar and the tiles, and it only works where the column has free space beside it.
- **Overlay thumb on hover.** This is the shadcn and Radix pattern: a thin thumb with no track over the content's edge, shown only on hover or scroll. It covers the tiles' edge, where the selected tile's check mark sits, and on touch it gives no sign that the list scrolls.

## Consequences

- On desktop, content that overflows shifts inward by the gutter once ui-sdk upgrades. That shift was accepted to keep the gutter only where something scrolls.
- No test covers the native scrollbar: browsers draw it outside the page, so it is checked by hand (testing guide, rule 10).
