# The 404 page is a red band between tape strips

The 404 page is built from Marathon's "Still there?" dialog: a full-width red band with diagonal stripes on pure black, with no **Header**, so the band is the only thing on screen. The error code repeats along a dim red tape strip on the band's top and bottom edges, like the strips on Marathon's codex pages: wide bold Alloy Sans, a plain zero, and a thin plus between repeats. The strips scroll like tickers, the top one right to left and the bottom one left to right, and stay still with reduced motion. Screen readers hear it once.

The red and pink are literal values in the page, not tokens, because nothing else uses them.

## Considered Options

The label's place was chosen from a throwaway picker, then the picker was deleted.

- **Header and the site's dark grey**: keeps every section one click away, but the page lost the drama of the reference.
- **Tab**: a small label tab on the band's top edge.
- **Serial**: a barcode row between the sentence and the button.
- **Stripe**: the label set diagonally inside the first black stripe.
- **Corners**: large readouts in the top corners of the screen.
- **Tape with a gap**: the strips held off the band by a thin black line. The reference attaches them.
- **Tape in Geist Mono**, for its slashed zero: the reference sets its strips in a wide bold face.

## Consequences

- The only way onward from the page is the button to the **Map**.
- The tape strips' dim red on dark red is below WCAG AA contrast by design. The accessibility check leaves contrast to design review (ADR-0026) and checks them under every other rule. Screen readers hear the error code from the top strip.
