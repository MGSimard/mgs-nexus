# The Menu sits on a grid of whole cells

The Menu (ADR-0028) is laid out on the grid it draws. The grid's cell is 48px, or 32px below 46rem wide or 480px tall. The script fits as many whole cells as the viewport holds and centres the leftover space as an even margin, so a grid line never lands mid-cell at a screen edge. It writes the cell size, the offset and the counts to custom properties on the root, and places each tile in whole cells. The Menu's title and Close take the top two rows, and one cell of margin runs down each side and along the bottom. On wide screens the tiles form a 2×2 with a one-cell gutter. Below 46rem they stack into one column, still one cell apart, unless that leaves a tile under two cells tall, too short for its name. Then they form the 2×2 as well, as on a phone held sideways. When the 2×2 can't give every tile two cells either, all four tiles become rows one cell tall, and each name is set like the current tile's bar, without its summary.

The grid lines are the tile edges. A tile sits 1px inside its cells' top-left lines, so the lines on its right and bottom edges stay visible. A tile has no border. The page behind the Menu shows the grid, and each tile is a flat panel over it. Close has no background until it is hovered or pressed, so its text, not its box, ends at the tiles' right edge, and the box overhangs by its padding. The text inside a tile starts one cell from its top-left corner. The section name is one cell tall, and the summary's line height is half a cell. The bar along the bottom of the current tile is one cell tall too.

The first stroke of MGSIMARD lines up with the tile just inside the left grid line. Maratype leaves 30 of its 900 units before the M, so the title offsets that space by 1/30 em at either size.

Each tile shows its name and its summary. Only the current section's tile has a bar: it holds the live page above an accent bar that reads its name and `Return to page`. Its name and summary stay in the link for screen readers but are hidden on screen, since the page fills the tile. Hovering a tile inverts it to a light panel.

The Menu no longer shows sector codes, `Enter sector` or the `No signal` placeholder. On a tile, the code repeated what the section name already said, and the placeholder repeated on three of the four tiles. The landing page's HeroNav keeps its sector codes as a stylistic choice; this decision covers only the Menu.

The page still zooms into the current tile, and the other tiles still wipe in from the left, as ADR-0028 describes. Each wipe takes 260ms and they start 25ms apart. They used to take 420ms, starting 60ms apart after a 100ms wait, which left the last tile unreadable and unclickable until well after the Menu opened. Only the target the zoom measures has changed: it is now the tile above its bar.

Chosen from an /emil-prototype run on the Menu. The run took cues from Marathon, Cyberpunk 2077 and neo-industrial references, without copying any of them.

## Considered Options

- **Current**: a 3rem grid centred behind tiles that were sized with a 1.5rem inset and a 0.5rem gap, so no tile edge met a grid line. Rejected as the starting point.
- **Registry**: no grid. A `+` mark sits in the gutter at each real tile corner, the tiles are flat panels, and the text sits below the art rather than over it. The calmest option, but four mostly empty tiles still showed how little there is to show.
- **Snapped**: the grid is the structure. Chosen.
- **Manifest**: the current page as a large screen, with the sections as a list of rows. It suits sections of unequal weight, but it moves furthest from the tile model.
- **Telemetry**: full-width bands with outlined section names and a tick per project. The strongest reference to the neo-industrial work, but the page shrinks into a small window and the ghost type is loud.

A stepped wipe, one jump per cell, was tried for Snapped's entrance. At 360ms its steps read as dropped frames, so the tiles use the same smooth wipe as before.

## Consequences

- Tile sizes jump by a whole cell as the window resizes, rather than growing smoothly.
- The layout comes from the script. Until the script runs, the custom properties are unset and the Menu has no layout, so it only works with JavaScript. The Menu is a ui-sdk Dialog, which needs JavaScript anyway.
- A new section adds a tile. Five or more tiles need a new placement in the script, which only places a 2×2 or a single column today.
