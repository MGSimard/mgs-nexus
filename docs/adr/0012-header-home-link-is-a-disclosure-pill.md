---
status: superseded by ADR-0038 (the Menu's title links home)
---

# The Header's home link is a disclosure pill

The **Header**'s home link is a two-segment pill in the 10rem slot on its left, built from Marathon's `01` identity pill: a grey segment (`--gray-78`) reading `GUEST` in Alloy Sans, then a tan cap (`--tan`, sampled from the game with its menu grain divided out) holding a crosshair map cell. On hover, or keyboard focus, the cap's tan sweeps left over the whole pill and "MAP" fades in beside the crosshair, naming where the link goes: the landing page and its **Map**. As in the game, where this pill names the player, it names the visitor: every visitor is a guest. The game's emblem, slot number (`01`) and rank (`III`) are not carried over: the emblem is the game's mark, and the numbers would be the made-up counts #13 rules out.

It is a plain link wrapped in ui-sdk's Button (`<ui-button><a href="/">`), like the section tabs, so ui-sdk owns its keyboard and link behavior. The sweep is a `clip-path` inset on an `aria-hidden` layer. Its `aria-label`, "Guest, back to the Map", says where it goes and still begins with the visible label. Visually hidden text was tried first, but browsers insert a space where it meets the flex segment, giving "Guest , back to the Map".

Values: pill 2.4rem tall (the tab height), cap 2.5rem, a 0.1875rem seam between the segments, label 1rem (the tab labels' size) with 0.04em tracking, sweep 260ms on `--ease-out-quint`, "MAP" fading over 180ms while sliding 0.5rem into place. With reduced motion the sweep is instant.

## Considered Options

The options were built side by side in a throwaway picker inside the real Header, then deleted.

- **`MGSIMARD` in the grey segment** (the first version of this pill): the site's name on every page, but it fits the 10rem slot only at 0.8125rem, smaller than the tab labels, and it names the site, where the game's pill names the player.
- **Badge**: grey wordmark with the glyph in a static tan cap. Closest to the reference, but says nothing about where the link goes.
- **Inverted**: a small grey glyph cap and the wordmark in Maratype on tan. Echoes the landing heading, but strays furthest from the reference and adds a second display face to the Header.
- **Plate**: a square tan `//MGSIMARD` mono plate with corner brackets closing in on hover. Reads as the game's selection cursor, but the brackets replace the focus outline on this one link only.
- **Callsign**: a serif title over a mono `mgsimard.dev` caption with a hatched rail. Taller than the tabs and the loudest text in the Header.
- **Barcode, Terminal, Decode, Hazard, Misprint**: a Code 39 ticket, a green prompt typing `cd /`, glyph cells decoding to letters, red hazard livery, and misregistered print layers. Each is louder than the tabs it sits beside, and Terminal and Decode move constantly.
- **Shutter, Push, Backwipe, Locator** (variations on this one): the tan as three snapping slats; the whole pill sliding to a `← MAP` panel; a wipe in from the left with an arrow; and the sweep plus five ticks marking the current section. Shutter felt busy, Push loses the name on hover, Backwipe leaves two tan blocks side by side, and Locator's ticks come close to the no-badges rule.
- **A glyph beside the wordmark in the grey segment**: does not fit. At the tabs' 1rem, `MGSIMARD` in Alloy Sans Bold is 123px, and the 10rem slot leaves about 100px for it once the cap and seam are taken out.

## Consequences

- Outside the landing page, the site's name appears only in the page title and the narrow-screen section menu (ADR-0013), not in the Header bar.
- "Guest" can suggest a sign-in the site doesn't have.
- The pill is about 38px tall, the tabs' height, just under the 40px desktop target size.
- Hover only enhances: on touch screens the pill keeps its resting look and a tap navigates.
- `--tan` is a new color token, introduced for this link.
