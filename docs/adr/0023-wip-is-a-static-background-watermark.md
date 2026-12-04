# WIP is a static background watermark

A WIP project is marked by "WIP" repeated in diagonal rows across the whole page background, behind every element, on its dossier and on the tab pages while it is selected. It replaces the Badge chips; Remake is no longer marked and the write-up discloses it. The rows alternate a faint fill with a 1px outline, after Marathon's passphrase screen, and the mark never moves.

The words are CSS generated content (`::before`), not text in the DOM, and the layer is `aria-hidden`. Accessibility audits skip generated content, so a deliberately low-contrast decoration doesn't fail the colour-contrast check the way the dossier's title ticker does. The status still reaches screen readers through a visually hidden "(work in progress)" in the title.

## Considered Options

- **A chip after the title, or on the line under it**: the chip either wraps alone onto its own line or crowds the Discipline / Platform line, and it is the only badge-like mark left once Remake goes.
- **The watermark over the gallery or hero**: repeated words fight the captures a WIP project needs to show.
- **Drifting rows**: ruled out; it stays static.
