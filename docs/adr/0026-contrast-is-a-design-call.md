# Contrast is a design call, not an automated check

The axe check in `e2e/pages.spec.ts` runs every WCAG 2.1 A/AA rule except `color-contrast`. Low contrast on this site is a deliberate look: the hero's current-role line (ADR-0011), the 404 tape strips (ADR-0016), the Dossier's title ticker and Discipline/Platform line, and the Work tabs' Platform labels and counts all sit below 4.5:1 on purpose. Muting each one by selector grew with every design pass and hid those elements from the other rules too, so the rule is off instead and every element stays under the rest.

## Consequences

- A text colour that is unreadable by accident won't fail a test. Contrast is judged when a design is settled, by eye.
- The selector list that kept ADR-0011's current-role line and ADR-0016's tape strips out of the scan is gone; both are now checked by every other rule.
