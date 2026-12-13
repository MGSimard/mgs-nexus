---
status: superseded by ADR-0038 (the pill is gone, and the exception with it)
---

# The GUEST pill is exempt from axe's label-in-name check

The header's IdentityPill shows `GUEST` as the visitor's in-world identity. On hover and focus, a `MAP` sweep covers it to announce where the link goes. Its accessible name is "Guest, back to the Map". WCAG 2.5.3 (Label in Name) exists so a voice-control user can say what they see. The two words are never fully on screen together, and each is in the name, so "click Guest" and "click Map" both reach the link. axe's `label-content-name-mismatch` rule reads both spans as one string, `GUEST MAP`, and fails the link because the name doesn't contain that phrase. The accessibility test in `e2e/pages.spec.ts` therefore ignores that one rule on `#landmark` only. Every other rule on the pill, and that rule on every other element, is still checked.

## Considered Options

- **Drop the `aria-label`**: the name becomes "GUEST MAP", and screen readers lose "back to the Map".
- **Rename to "Guest Map, back to the Map"**: passes, but repeats "Map" and reads as a different name.
- **`aria-hidden` on the sweep**: axe still counts the sweep's text as visible and fails the pill.
- **Draw `MAP` with CSS or SVG instead of text**: rejected, because it only games the check. It hides the word from axe and changes nothing for users.

## Consequences

- A change to the pill's words updates its `aria-label` so that each visible word stays in the name. The test won't catch a mismatch on `#landmark` any more.
