# Layout

## Page shell

```
Which page?
├── The landing page or the 404 page → Layout
└── Any other page → PageLayout
```

`PageLayout` adds the Tower and the wrapper the Menu zooms. Its slots are `head`, `panel` (the page's controls in the Tower, `docs/design/tower.md`) and the default. `<main>` goes directly in the default slot, because the Tower reserves its width with a margin on that sibling.

```astro
<PageLayout
  title={`${intelPages.resources.name} | Intel | ${SITE_TITLE}`}
  description="MGS_NEXUS // INTEL // SCOPE_RESOURCES">
  <main>
    <h1 class="visually-hidden">{intelPages.resources.name}</h1>…
  </main>
</PageLayout>
```

```astro
<!-- Incorrect: a visible header with a title and a count above a list -->
<main>
  <header>
    <h1>Resources</h1>
    <p>57 items</p>
  </header>
</main>
```

- **List pages have no visible header.** The Tower already shows where you are, so the content starts at the top edge and the `<h1>` is `visually-hidden`. A visible `<h1>` is for a page about one thing: a Dossier, a Log.
- **A Dossier's text has its own space beside the captures.** It never lies over one, and in a wide window it stays in view while they change, so it can always be read.
- **No second bar, breadcrumb, footer or sidebar.** Page controls go in the Tower.
- Hidden text uses the global `.visually-hidden` class. Don't redefine it in a component.

## Spacing

| Size      | Between or around                                                                                |
| --------- | ------------------------------------------------------------------------------------------------ |
| `2px`     | Tower squares and the bars in its panel                                                          |
| `4px`     | images in a wall, rows in a list (`0.25rem`)                                                     |
| `0.5rem`  | tiles, neighbouring buttons, a list page's `<main>` padding                                      |
| `0.75rem` | reference covers, and the padding at the start of a row or inside a bar or tooltip               |
| `1rem`    | cards, columns inside a row, and the inline padding of a text button, an input or `ProgressLink` |
| `1.5rem`  | groups in a list, sections of a reference page                                                   |

List pages run almost to the window's edge: `main { padding: 0.5rem }`. Reading pages get a margin beside the text that grows with the window: `clamp(1.25rem, 4vw, 4rem)` on a Dossier, `clamp(1rem, 2.5vw, 3rem)` on a Log.

## Corners and depth

Corners are square. The only radii are `0.125rem` on shells and carousel dashes, `0.25rem` on a Dossier's emblem, `0.2rem` on the InfoCard key hint and the pill-shaped grip on a phone sheet.

Drop shadows exist only on the landing page, where `InfoCard` and the region brackets have to stand off a busy backdrop. An inset `box-shadow` is allowed as a marker line on one side of an item.

## Heights and scrolling

- A view that fills the window uses `100dvh`. The Tower uses `100svh`. Never `100vh`, which is taller than the visible page on phones.
- The viewport tag has no `viewport-fit=cover`, so the browser keeps the page clear of the notch by itself. Only something fixed to the bottom edge needs `env(safe-area-inset-bottom, 0px)`, because Chrome on Android draws the page under the phone's gesture bar.
- The document scrolls by default. A region scrolls inside the page only when something beside it must stay in view, and then it is a `ScrollArea` (`docs/design/components.md`).
- A layout that fills the window also needs a short-window version, at `height < 38rem`, where it scrolls instead of cutting content off.

## Breakpoints

`52rem` is the site's breakpoint: the Tower narrows from `4rem` to `3rem` there. Start with it, and use another only when your content breaks at a different width.

| Query                                         | Where                                   |
| --------------------------------------------- | --------------------------------------- |
| `(width < 52rem)`                             | the default                             |
| `(width < 60rem)`                             | Dossier, image viewer                   |
| `(width < 64rem)`                             | References, Stack, the Menu's summaries |
| `(width < 48rem) and (orientation: portrait)` | the landing page                        |
| `(width < 46rem)`                             | the Menu                                |
| `(width < 42rem)`, `(width < 35rem)`          | Logs                                    |
| `(width < 32rem)`                             | the Log archive                         |
| `(height < 38rem)`, with a minimum width      | short windows on the Work pages         |

Write queries in rem and range syntax. Nest one inside the rule it changes, or group it at the end of the `<style>` when it changes several:

```css
/* Correct */
a {
  font-size: 1.5rem;
  @media (width < 52rem) {
    font-size: 1.25rem;
  }
}

/* Incorrect */
@media (max-width: 768px) {
  a {
    font-size: 1.25rem;
  }
}
```

A component whose size depends on its column, such as a reference cover, uses `container-type: inline-size` and `cqi`.

## Stacking

- A component that uses `z-index` inside sets `isolation: isolate` on its root and stays between `-2` and `3`.
- The Tower is at `2`. A page's own layers stay below it.
- The grain and scanlines sit at `1000`, above everything. `Layout` adds them, so pages never do.

## Backdrops

```
What does the page show?
├── What runs behind the site, or where it breaks → MaintenanceTunnel
├── A Dossier for a WIP project → WipMark
└── Anything else → the plain --background
```

The Maintenance Tunnel marks a change of setting, so on an ordinary page it would mean nothing.
