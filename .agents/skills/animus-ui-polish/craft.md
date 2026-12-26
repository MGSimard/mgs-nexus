# Craft

These are the mistakes past reviews found again and again, on finished pages. `DESIGN.md` has the exact sizes, colours and timings, and it wins where the two disagree. ui-sdk handles keyboard and focus inside its own parts, so check what was built around them.

## Press and touch

- Everything you can press changes the moment it's pressed. The browser's own tap flash is turned off, so without an `:active` style a phone shows nothing until the next page loads. Keep `:active` outside the hover query.
- Hover styles sit inside `(hover: hover) and (pointer: fine)`. Otherwise they stay on after a tap.
- Tap targets keep their size in the smallest window. Flex and grid shrink them first when room runs out.
- Whatever looks like a link is one.
- A press outside an open panel closes the panel and does nothing else. If the backdrop lets it through, it opens whatever is underneath.

## Keyboard

- The focus ring shows on every item. It goes missing when a scroll area clips it, or when it matches the item's focused colour.
- Focus moves into what opens, and back to what opened it on close. After a choice that removes the focused item, it lands on something nearby.
- A panel comes right after its button in the HTML, so Tab goes into it.
- Anything opened with a key appears at once.

## Windows and content

- The page works in a short window too. A phone on its side, around 800 by 360, is the size that gets forgotten: the title is out of reach, controls shrink and labels vanish.
- The longest real content fits, and so do the shortest and none at all. Check at 320px wide, because a fixed height overlaps its neighbour as soon as text wraps.
- Nothing jumps when something arrives late. Images, results and messages have their space from the start.
- Repeated bars and the gaps between them are whole screen pixels. On a screen scaled to 125%, a fraction makes some of them wider than others.
- A label sits closer to its own control than to the one before it.
- A heading looks bigger or heavier than what's under it.

## Motion

- Under reduced motion nothing moves, starting with the first frame, and changing the setting takes effect without a reload.
- Motion that runs by itself pauses off screen and in a hidden tab, and picks up where it stopped. If it follows the clock, it whirls to catch up when the visitor returns.
- Anything drawn from measurements redraws at most once per frame while the window resizes. It never measures while something is scaling the page, because the sizes come out wrong.

## Loading

- Images on the first screen load right away and the rest load late, each at the size it's shown.
- An image hidden with CSS can still download. Check that the phone layout doesn't load the desktop picture.
- The next image in a carousel is ready before anyone asks for it, and that means unpacked too. Unpacking a big one at the last moment drops frames.

## Messages

- An error shows up where the person acted, and it's true in every case that triggers it.
