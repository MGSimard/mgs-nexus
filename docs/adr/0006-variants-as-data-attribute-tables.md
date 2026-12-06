# Variants are a `defineVariants` table rendered as `data-*` attributes

Each UI component's Variants are declared in a plain `.ts` table beside it (for Button, a `button.ts` next to `Button.astro`), built with a small in-house `defineVariants` helper. The component imports the table for its prop types and renders each Variant as a `data-*` attribute (`data-variant="ghost"`, `data-size="sm"`); its CSS styles those attributes.

## Considered Options

- **cva / tailwind-variants**: the same `{ variants, defaults }` shape, but their job is mapping props to class strings, which hand-written CSS styled from `data-*` attributes (ADR-0002) has no use for.

## Consequences

- Compound Variants (a style for one combination) are CSS attribute selectors such as `[data-variant="danger"][data-size="sm"]`, not entries in the table.
- Axes are independent, as in cva. The types allow every combination, including ones with no meaning.
- `data-variant` matches the attribute ui-sdk's own docs use for button variants.
