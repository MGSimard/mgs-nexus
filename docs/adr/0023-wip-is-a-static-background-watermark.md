# WIP is a static background watermark

A WIP project is marked by "WIP" repeated in diagonal rows across the whole page background of its dossier, behind every element. The tab pages don't mark it: there the hero viewer covers most of the background, so the rows only showed through the gaps and read as noise, and the dossier is where a project is opened. It replaces the Badge chips; Remake is no longer marked and the write-up discloses it. The rows alternate a faint fill with a 1px outline, after Marathon's passphrase screen, and the mark never moves. Tuned on a live dossier: Alloy at 4.6vmax, rotated −30°, rows touching (no gap), fill at 2% white and outline at 3%.

The words are CSS generated content (`::before`), not text in the DOM, and the layer is `aria-hidden`. Accessibility audits skip generated content, so a deliberately low-contrast decoration doesn't fail the colour-contrast check the way the dossier's title ticker does. The status still reaches screen readers through a visually hidden "(work in progress)" in the title.

## Considered Options

- **A chip after the title, or on the line under it**: the chip either wraps alone onto its own line or crowds the Discipline / Platform line, and it is the only badge-like mark left once Remake goes.
- **The watermark over the gallery or hero**: repeated words fight the captures a WIP project needs to show.
- **Drifting rows**: ruled out; it stays static.
- **Stamp** (one giant outlined "WIP" across the page): reads as one declaration, but its letter shapes sit behind the write-up and are either invisible or fighting the text.
- **Ledger** (small Geist Mono "WIP" in tight offset rows, like security paper): the most visible behind the write-up, so the noisiest under reading text, and the least like Marathon.
- **Also on the tab pages while the project is selected**: tried first and dropped; see above.
