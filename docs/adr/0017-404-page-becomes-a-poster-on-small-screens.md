# The 404 page becomes a poster on small screens

Below about 70rem the desktop band's stripes ran behind the sentence and the button, and a phone held sideways had to scroll. On upright screens under 72rem, and on any screen under 34rem wide, the title now breaks into two lines sized to the screen's width, the button spans the band, and the stripes shrink to a 4rem row along its bottom edge.

On a landscape screen under 30.125rem tall, which is the height of the desktop band with its tape strips, the title is one large line above the sentence and the button, with no stripes. On other landscape screens the desktop layout stays, and the stripes stop 17rem from the left edge and run off the right one, so they never reach the text.

## Considered Options

The options were built in a throwaway picker, then the picker was deleted.

- **Corner**: the desktop layout with the stripes moved into the bottom right corner. Phones kept only a sliver of them.
- **Takeover**: the band fills the screen, stripes above and text below. It loses the band on black, and the stripes end in a flat edge.
- **Dock**: a shorter band with the button fixed to the bottom of the screen, far from the message it answers.

## Consequences

- Phones held sideways show no stripes.
