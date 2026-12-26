# Interaction

ui-sdk owns keyboard, focus, ARIA and link behavior. This file covers what is left to the site: how each state looks and moves.

## States

| State               | Look                                                                    |
| ------------------- | ----------------------------------------------------------------------- |
| Rest                | `border: var(--edge)` on `--background`                                 |
| Hover               | inverted: `color: var(--background)` on `background: var(--foreground)` |
| Press (`:active`)   | same as hover                                                           |
| Keyboard focus      | the global ring, inherited. `Button` and `ProgressLink` also invert     |
| Current or selected | `--accent` with `--accent-foreground`                                   |
| Toggled on          | inverted, like hover, and it stays                                      |

- **Hover goes inside `@media (hover: hover) and (pointer: fine)`. `:active` goes outside it**, so touch gets feedback and a tapped item doesn't stay lit.
- Items never scale, lift, glow or gain a shadow on hover.
- A `--foreground` item hovers to `white`.
- A text link without a box is underlined on hover, or goes from `--foreground-muted` to `--foreground`.
- When a row or card is one link but also holds tags or other text, keep the `<a>` on its title and stretch it with `a::after { content: ""; position: absolute; inset: 0 }`, so its accessible name stays short. The stretched link covers the row, so nothing else in it can be pressed: no second link and no button. A hovered row lights its border to `--foreground` and inverts only the square at its end.

```css
/* Correct, from Button */
&:focus-visible,
&:active {
  color: var(--background);
  background: var(--foreground);
  border-color: var(--foreground);
}
@media (hover: hover) and (pointer: fine) {
  &:hover {
    color: var(--background);
    background: var(--foreground);
    border-color: var(--foreground);
  }
}

/* Incorrect */
&:hover {
  background: var(--accent);
  transform: translateY(-2px);
}
```

## Focus ring

The global `:focus-visible` rule draws a 1px ring 2px outside the item. **A component never sets its own ring width or colour**. Three adjustments exist:

- The ring would be clipped, because the item fills its frame: `outline-offset: -1px`.
- The item is in the Tower, its panel or the Menu: `outline-offset: -4px`.
- The item is light when focused: `outline-color: var(--background)`.

The Map's regions are the exception. They show focus with corner brackets and an inverted label.

When the ring belongs on a different element than the focused one, remove it there and give that element `outline: var(--focus-outline)` and `outline-offset: var(--focus-offset)`.

Safari reaches links with Option+Tab, not Tab. Keep links' native focus order, and never add `tabindex` to a link.

## Nothing is disabled

A control that can't be used is hidden, or it works and explains the problem when pressed. Never use `disabled` or a greyed-out look.

## Touch

- Everything tappable gets `touch-action: manipulation`. Controls in the Tower and the Menu also get `user-select: none`.
- **Every tap target is at least `2.75rem` on each axis under `(pointer: coarse)`.** When the visible shape is smaller, extend it with an invisible `::before`, as `Button` does. With a mouse, rows go down to `2.25rem` and tag bars to `1.625rem`. Carousel dashes are the one exception: `2.75rem` tall and as narrow as they need to be, because a tap that misses still lands close by.
- Nothing is reachable by hover alone. A tooltip or an info card only repeats what the page, the accessible name or the destination already says.

## Motion

```
What changed?
├── Nothing the reader did → no motion
├── The keyboard opened a tooltip or a Tower panel, or arrow keys moved a selection → instant
├── A colour → 120ms var(--ease-out-quad)
├── Something opened → 140ms to 280ms var(--ease-out-quint)
└── Something closed → 100ms to 160ms var(--ease-out-quad)
```

Closing is faster than opening, because the reader has already decided to leave.

| Part            | Opens                                       | Closes  | Moves                         |
| --------------- | ------------------------------------------- | ------- | ----------------------------- |
| Tooltip         | `140ms`                                     | `100ms` | opacity, `0.25rem` slide      |
| InfoCard        | `180ms`                                     | `120ms` | opacity, scale from `0.96`    |
| Tower panel     | `280ms`, bars `8ms` apart                   | `160ms` | slides in from the right edge |
| Log archive     | `240ms`                                     | `160ms` | slides in from the right edge |
| Bookmark's fill | `220ms`                                     | `160ms` | the plate floods the body     |
| Menu            | `560ms` on `cubic-bezier(0.32, 0.72, 0, 1)` | `340ms` | the page zooms into its tile  |

- The Menu is the only motion over `300ms` that a press causes, besides walking between a Dossier's captures. It moves the whole page, and nothing else does.
- **On a Dossier the wheel moves through the captures**, and over the write-up it scrolls the write-up. A sideways swipe or a drag with the mouse does the same, and on a touch screen up and down stays with the page. The captures are walked into, on every Dossier and in the image viewer, and the motion follows the hand. A press on the picture's right or left side walks to the next or previous one, a press on a dash further away dissolves there in `280ms`, and the slideshow drifts in while it waits. The image viewer always comes to rest on a whole image, because people open it to look closely, so one notch of a mouse wheel walks all the way to the next one. Under reduced motion the next capture takes the place of the last one at once.
- A slideshow stops when someone uses it, and starts again once it has been left alone for as long as it shows one capture (`playSlideshow`).
- **Images appear as soon as they load, and nothing fades or slides in on scroll**. It delays what people came to see.
- Motion without a cause belongs to the scenes: the landing page, Stack and the 404 page's tapes. The Dossier's title ticker and its slideshow are the only exceptions.
- Animate `transform`, `translate`, `scale`, `opacity`, `clip-path` and colours. Never animate a size or a position that moves its neighbours.
- **Nothing moves under `prefers-reduced-motion: reduce`**, and colours change at once. Write motion inside `(prefers-reduced-motion: no-preference)`, or cancel it with `transition: none`. The tooltip's fade is the one that stays.
