---
name: animus-ui-color
description: Choose and fix colours, shadows, borders, corners and gradients. Use when making a colour, a palette or a dark theme, when text is hard to read, or when an edge or a corner looks wrong.
---

# UI color

`DESIGN.md` says which colours exist, so use its tokens. Come here to make a new one, or to fix one that looks wrong.

## Colour

- **Write it in `oklch()`**, where lightness matches what the eye sees. A lightness of 0.5 looks as bright in yellow as in blue, which isn't true in `hsl()`.
- **Text that's hard to read needs a bigger gap in lightness.** More colour or another hue does nothing for it.
- **A scale keeps one hue from end to end.** Colour strength drops towards black and white, because screens can't show much there.
- **The same strength doesn't look the same in every hue.** Match siblings by lightness, then give each the same share of the most its hue can reach.
- **Check that an ordinary screen can show it.** If it can't, lower the strength, and put the stronger one behind `@media (color-gamut: p3)`.
- **Make a hover or a tint from its token** with `color-mix()`, so it follows when the token changes.
- **A dark theme gives each role a new colour.** What's closer to the viewer is lighter, strong colours calm down, and shadows give way to a light edge.
- **Greys lean slightly towards the main colour.** Pure grey looks like nobody chose it.

## Edges and depth

- **One cue per surface:** an edge, a fill or a shadow. Stacking them looks undecided.
- **A shadow is a few soft see-through layers.** One big one looks fake.
- **An inner corner is the outer one minus the gap between them.** The same radius on both pinches the corner.
- **A picture's edge is pure white or black, mostly see-through.** A tinted one looks like dirt.
- **A long gradient shows bands.** Add stops that ease in and out, or a little noise.
- **Fade content out with `mask-image`.** A gradient laid on top only matches one background.
