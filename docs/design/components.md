# Components

```
What do you need?
├── The one main way onward from this view → ProgressLink
├── A page link, page control or search → the Tower (docs/design/tower.md)
├── An action shown as an icon → Button
├── An action shown as a word → a text button, styled in your component
├── The name of an icon or a thumbnail → Tooltip
├── A preview of where a link leads → InfoCard
├── A region that scrolls while something beside it stays → ScrollArea
├── Several images in one place → ui-tabs with CarouselDashes and walkCaptures
└── An image at full size → ImageViewer
```

## Button

Use for an action shown as an icon. For the main link of a view use `ProgressLink`. For icons in the Tower use `TowerActions`.

Variants: `icon`. Nothing else exists. There is no `primary`, `secondary`, `ghost` or size.

- `label` is required and becomes the `aria-label`.
- **`bare` is required inside a ui-sdk part that wraps its own `<button>`**: a trigger or Close. Without it two parts bind one element and overwrite each other's attributes.

```astro
<!-- Correct -->
<ui-dialog-close>
  <Button variant="icon" bare label="Close">
    <Fragment set:html={uiIcon("close")} />
  </Button>
</ui-dialog-close>

<!-- Incorrect: no such variant, and the text belongs in a text button -->
<Button variant="primary">Clear search</Button>
```

A new variant is a value in `src/components/ui/button/button.ts`, rendered as a `data-*` attribute.

## Text button

There is no shared component. `ListResults` has the reference one: a plain `<button>` inside `<ui-button>`, `2.75rem` tall, `1rem` inline padding, `border: var(--edge)`, inverted on hover and press.

```astro
<ui-button>
  <button type="button">Clear search</button>
</ui-button>
```

Inside a bar or panel that already has an edge, drop the border: the Menu's Close and the filter's Clear.

## ProgressLink

Use for the single main way onward: `Open dossier`, `Return to Map`. One per view, because two red bars mean the view has no main action. Any other link is plain text, a row or a Tower square.

Props: `href`, and `back` for a link that returns, which moves the arrow to the left and flips it. It always fills its container's width. It is a link, so an action on the same page uses a button.

```astro
<!-- Correct -->
<ProgressLink href="/" back>
  Return to Map
</ProgressLink>

<!-- Incorrect: a second main action, to another site -->
<ProgressLink href={p.source}>Source</ProgressLink>
```

## Tooltip

Use to name an icon or a thumbnail. For a sentence about a destination use `InfoCard`. For anything the reader must know, put it on the page, because touch never shows a tooltip.

- **An icon in the Tower**: wrap it in `<TowerTooltip label="…">`. It opens on the left after 600ms. The icon keeps its own `aria-label`.
- **Profile links** on the landing page and in the Menu use `<TowerTooltip label="…" side="top">`. The tooltip and the link's accessible name both identify the account and platform.
- **Items in a list**: one `ui-tooltip` for the whole list, with `<TooltipContent side="top" />`, `delay="300"`, and a `ui-tooltip-trigger for="…" payload="…"` around each item's art. See `ShellSelect.astro`.

`TooltipContent` takes `side`: `left` (default) or `top`. Nothing else exists.

A tooltip ignores the pointer, so it closes as soon as the pointer leaves its trigger. Hovering the tooltip doesn't keep it open.

## InfoCard

Use to preview a link's destination in a sentence, on hover or keyboard focus. The Map is its only user. The trigger is always a working link, and a tap follows it without opening the card. A card with its own buttons is not an `InfoCard`: it needs a ui-sdk Popover.

It has no variants. Compose the content from `InfoCardBody` and `InfoCardFooter`, which names what pressing the link does. There are no other parts.

```astro
<!-- Correct -->
<InfoCard title="work">
  <a slot="trigger" href="work">
    work
  </a>
  <InfoCardBody>
    <p>Finished & ongoing web & gamedev projects.</p>
  </InfoCardBody>
  <InfoCardFooter>Navigate</InfoCardFooter>
</InfoCard>

<!-- Incorrect: a control inside a card that touch can't open -->
<InfoCard title="work">
  <button type="button">Open</button>
</InfoCard>
```

## ScrollArea

Use when one region scrolls while something beside it stays in view: the project list, a Dossier's write-up. Otherwise let the document scroll. Tower panels already scroll on their own.

- `label` names the region for screen readers. Set it when the content has no focusable items, as with a write-up.
- `bar` is `end` (default) or `start`. Use `start` for a list against the Tower.

```astro
<!-- Correct -->
<ScrollArea class="body" label="Write-up">
  …
</ScrollArea>

<!-- Incorrect: a native scrollbar inside the page -->
<div style="overflow-y: auto">…</div>
```

## Carousel and image viewer

- **Several images are a `ui-tabs`**: a `ui-tabs-panel` for each image, `CarouselDashes` as the list of tabs, and `walkCaptures` from `src/lib/walk.ts` for the swipes, drags, wheel and motion between them. Images never slide sideways. That rules out ui-sdk's Carousel, which scrolls its slides and holds them still while a finger is down.
- `CarouselDashes` takes `label` and `names`. It draws one dash for each image, together as wide as the picture, however many there are, so never write a position as text. All of them are equally wide in whole screen pixels, and the current one takes the pixels left over.
- **A picture is its own controls.** `PictureButtons` lies over it with Previous on the left quarter, the slot on the middle half and Next on the right quarter, and shows a button only while it has keyboard focus. Call `pressPicture` on the picture, which takes every press, turns the mouse into the icon of the button it is over, and can still be swiped and dragged. The middle opens `ImageViewer`, and in the viewer it zooms. Once zoomed, two fingers pinch the picture larger or smaller.
- One image gets no Previous, Next or dashes, and its middle button covers all of it. No image gets the thumbnail on a gridded plate, as on a Dossier.
- `ImageViewer` is the full-size view. Give it an `id` and open it with `<ui-dialog-trigger for="{id}">`, adding `payload` to open on a given image. Its Close is a Tower square in the top right corner, exactly where the Menu button was. Never open an image in a new tab.

## Backdrops

`MaintenanceTunnel` and `WipMark` are chosen by `docs/design/layout.md`. `GlyphLava` is built but on no page, so add it only when the user asks for it.
