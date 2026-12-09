# Control icons are solid, decorative icons are hairline

An icon's style follows its role. An icon that is part of an interactive element, such as a button, a link or a carousel control, is solid: filled shapes coloured by `currentColor`, with cut-outs made by `fill-rule="evenodd"`, drawn on the same 16-unit grid as before. An icon that only decorates or labels content, such as the Ability icons (ADR-0018), the IdentityPill crosshair or the InfoCard input hints, stays hairline. Solid reads as something to press and holds its weight on the light hover fill. Hairline recedes, so decoration never competes with the controls beside it.

The glyphs in `src/lib/ui-icons.ts` are all control icons, so the whole set is solid. Play, pause, previous, next, chevron, expand, close and back were already closed 2-unit shapes and only lost their outline. External, web, game and source were drawn as lines and were redrawn as solid shapes.

The `icon` Variant's plate changed with it. It is now a 2.125rem square, coloured like ProgressLink's secondary tone (`--foreground` on `--background` with a 1px `--border`), and fills with `--foreground` on hover, focus and press. This replaces ADR-0024's 3.5rem × 2.125rem `--gray-24` plate. Its rules on `label` and `bare` still stand.

## Considered Options

- **Hairline everywhere**, as ADR-0024 had it. One style for every icon, but a 1.25px outline next to solid buttons reads as unfinished, and it is thin on the light hover fill.
- **Solid everywhere**. Decoration would then carry the same weight as the controls, and the Ability icons would lose the lightness that keeps them reading as labels.

## Consequences

- A new icon is drawn for its role. An icon needed both as a control and as decoration is drawn twice, solid and hairline. It does not reuse one style in the other role.
- The square plate is smaller than the 44px touch minimum, so the `icon` Variant extends its hit area to 2.75rem on both axes with an invisible `::before`. This replaces ADR-0024's rule that the hit area is the plate itself. Neighbouring icon buttons 0.5rem apart overlap their extensions slightly; the later button wins the overlap.
