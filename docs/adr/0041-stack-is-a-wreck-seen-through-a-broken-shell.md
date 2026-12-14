# Stack is a wreck seen through a broken shell

The Stack page shows each tool's logo, its name and what MGSimard uses it for, with nothing hidden behind a hover or a click. The tools sit left and right of a derelict ship drawn in coarse red pixels, which runs the length of the page and holds the list together. The ship has one sector per tool, and a thin line runs from the logo to its sector. It breaks up further down the page. Retired tools come last in their section, their sectors are debris, and no line runs to them.

Behind the ship is a blueprint: a square grid and large disc outlines. In front of it all is the site's own background colour, broken open around the content, so the stack reads as what is behind the scenes. That shell is flat, with no shadow, outline or cracks, and it never covers the content or the ship.

Logos of tools in use keep their own design and colours, on their own background colour. Those of Retired tools are all one dark grey in an empty outlined tile, next to a grey name in regular weight that stays easy to read, so someone looking for what MGSimard uses now can skip them at a glance. `src/lib/wreck.ts` measures the page and draws the ship, the blueprint and the shell in the browser. Without JavaScript the list is complete and readable on a plain dark page.

Chosen from several /emil-prototype rounds.

ADR-0042 moves the blueprint into the shared Maintenance Tunnel. The ship and shell stay in `src/lib/wreck.ts`.

## Considered Options

- **Human anatomy in the centre, such as a spine or ribcage**: wrong for a site that is neo-industrial and derelict.
- **A clean line-drawn ship, a steel gantry and a turned shaft**: the pixels suited the site better.
- **One picture of the ship fixed to the screen**: it held nothing together.
- **Arms from the ship to every tool**: a line that points to a sector says the same with less.
- **Parts of the landing page reused, such as its planet, photo and red half**: Stack should share its language, not copy it.
- **The shell worn away at random, or with a shadow and edges**: the first read as damage to the page, the second as a 3D object.
- **Logos in a single colour**: calmer next to the red ship, but it hid their designs.
