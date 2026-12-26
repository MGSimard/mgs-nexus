# Colours

Every token is defined in `src/css/global.css`. The site is dark only (`color-scheme: dark`), so there are no light values to write.

## Text

```
What is the text?
├── Sits on --accent → --accent-foreground
├── Sits on a --foreground fill (hovered, pressed, toggled on, tooltip) → --background
├── A name, a title, a label, a control or a value → --foreground (inherited, set nothing)
├── A sentence or description the reader reads after the title → --foreground-muted
└── Context that repeats or only sorts: Discipline / Platform lines, group labels, tag lists → --foreground-ghosted
```

`--accent` is never a text colour for something to read. It colours the wordmark on the landing page and large glyphs.

## Backgrounds

```
What are you filling?
├── The page, or a panel, sheet or card over it → --background
├── The current item, or the page's one main action → --accent
├── An item that is hovered, pressed or toggled on, or a tooltip → --foreground
├── A --foreground item that is hovered, pressed or open → white
├── A square in the Tower → var(--plate), which SiteNav sets
└── A quiet fill one step above the page → color-mix(in oklch, var(--background), white N%)
```

`N` is one of these steps:

| Step | Used for                                                                                                    |
| ---- | ----------------------------------------------------------------------------------------------------------- |
| 4%   | Menu tiles                                                                                                  |
| 6%   | the Log archive's search and open entry                                                                     |
| 9%   | Menu grid lines and tile bars, Close when hovered, the Log archive's current chapter, a Dossier's Abilities |
| 11%  | Tower squares, the shortest tag bar                                                                         |
| 22%  | the search row in a Tower panel                                                                             |

```css
/* Correct */
background: color-mix(in oklch, var(--background), white 11%);

/* Incorrect: a grey picked by eye, which won't follow --background */
background: #2a2a2d;
```

## Lines

- `border: var(--edge)` is the resting edge of every interactive item. Items that stand out by their fill have none: bookmark cards, reference covers and images, the Menu's tiles and everything in the Tower.
- `1px solid var(--border)` is every other line: dividers, panel outlines, grids.

## The accent

There is one red. It means one of four things:

- **You are here**: the current Tower square, the current Menu tile, the selected shell, and a thin edge on the open Log and its current chapter.
- **The main action**: `ProgressLink`.
- **A warning**: the 404 page's tapes.
- **A scene**: the landing page's right column and Stack's ship. The blocks on the empty Logs page are the one use as decoration outside a scene.

Hover never turns an item red. It inverts to `--foreground`, so red keeps meaning "current" while the pointer moves. The Menu button and the Menu's wordmark are the two exceptions.

## Tier colours

`--tier-*` are item rarities, not status colours: `--tier-green` doesn't mean success and `--tier-red` doesn't mean error. No component uses them at the moment.

## Raw colours

These are the only raw colours in components. Anything else is a token.

| Value                                                | Where                                                                                     |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `rgb(255 255 255 / 0.1)`, as a 1px outline at `-1px` | the hairline on images (`docs/design/icons-and-images.md`)                                |
| `oklch(0 0 0 / 0.6)`                                 | the backdrop behind a sheet                                                               |
| `--background` at 88% or 96% opacity                 | behind a full-size image, an open Tower panel and the names on the Map                    |
| Black at 35% to 72% opacity                          | the page dimmed behind the Menu, `InfoCard`'s footer and shadow, the Map brackets' shadow |
| White at 2% to 65% opacity                           | the Map's grid, crosses and sector codes, the WIP mark, the landing page's role and icons |
| `--ink: oklch(0.11 0.012 27)`                        | near-black on red, on the landing and 404 pages                                           |
| `--night: oklch(0.155 0.024 27)` and hues 23 to 27   | the Maintenance Tunnel and Stack's scene                                                  |
| The shades in `src/lib/wreck.ts`                     | Stack's ship, which is drawn pixel by pixel on a canvas                                   |
| Colours from content                                 | a bookmark's tint, a reference's `ground` and `ink`, a Stack logo's `ground`              |

A scene declares its colours as custom properties on its `<main>` or on the column they fill, and uses only those names below it. A colour used by one page stays there. A colour a second component needs becomes a token in `src/css/global.css`.

Write new colours in `oklch()`.

## Contrast

Judge contrast by eye when a design settles. Keep the landing page's current-role line and profile icons, the Dossier's title ticker, the Discipline / Platform lines and the Platform labels deliberately subdued.
