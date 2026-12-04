# Nothing on the site is disabled

Button no longer takes `disabled`, and Schema no longer shows it. No page used it, the sections are for reading and browsing, and two of its three looks were red and cyan placeholders.

The **Map**'s unbuilt regions were disabled too, through `InfoCard` and `HeroNav`. They are now ordinary links (ADR-0009), so `InfoCard` loses its `disabled` prop and Tooltip, and its footer loses the "Disabled" text.

## Bringing it back

A control that is off should stay reachable by keyboard, so people can find it and learn why it is off. A native `disabled` button can't take focus, and some browsers send it no pointer events, so its tooltip never shows.

For a Button, ui-sdk does this:

```html
<ui-button disabled focusable-when-disabled>
  <button aria-describedby="why">Publish</button>
</ui-button>
<p id="why">Add a title to publish.</p>
```

- Put `disabled` and `focusable-when-disabled` on `<ui-button>`. ui-sdk sets `aria-disabled` and blocks presses.
- Button also rendered `aria-disabled="true"` and `data-disabled` on the inner element itself, so the markup was right before the script ran. It never used native `disabled`.
- Style `:is(:disabled, [data-disabled], [aria-disabled="true"])`, with `cursor: not-allowed`.
- Add `disabled: { disabled: true }` to `states` in `src/components/ui/button/button.ts`, and Schema shows it again.
- Only the primary display look was designed: `--gray-30` text on `--gray-50`. Sample the others in-game.

ui-sdk's docs say a disabled link leaves the Tab order. Check a Button with `href` before relying on this for links.

To explain it in a popup, as the Map did:

```html
<ui-tooltip toggleable>
  <ui-tooltip-trigger>
    <a role="link" tabindex="0" aria-disabled="true">Stack</a>
  </ui-tooltip-trigger>
  <ui-tooltip-content hidden>Not built yet.</ui-tooltip-content>
</ui-tooltip>
```

- Leave out `href`, so there is nothing to follow. `role="link"` and `tabindex="0"` restore what the missing `href` takes away.
- With a real `<button>`, set only `aria-disabled="true"` and ignore its presses in script.
- `toggleable` lets a press or tap open and close the popup, so it works on touch screens.
- The tooltip describes its trigger, so a screen reader hears the reason. A Hover Card would not open on tap.
- Only the content gets `data-open`, so style the trigger's open look from there.

Commit `9752632` is the last one with the working version and its tests (`InfoCard.astro`, `HeroNav.astro`, `e2e/hero-nav.spec.ts`).

## Consequences

- A control that can't be used is hidden, or it works and explains the problem when pressed.
- Schema's Button table shows only the rest and current States.
