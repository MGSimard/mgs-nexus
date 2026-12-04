# Work page: Shell Select design handoff

Shell Select is promoted to the real route: `src/pages/work/index.astro` renders `src/components/ShellSelect.astro`, fed by `src/lib/work.ts` (which normalises `src/lib/work-projects.json`). The prototype harness is gone. Delete this note once the design is settled and its decisions are recorded as ADRs and glossary entries.

## How to resume

1. Start the dev server: `astro dev --background`.
2. Open `http://localhost:4321/work`.
3. Iterate on `src/components/ShellSelect.astro`. Follow AGENTS.md "Design iteration": make the edit, hand it back, run no checks until the user says the design is settled.

Opening prompt for the new session:

> Read `docs/work-page-handoff.md`. We're tuning the Shell Select layout for the Work page. Start the dev server and screenshot `/work`, then wait for my tweaks.

## Decision so far

Work page, decided from an 8-variant prototype run:

- **Chosen: Shell Select.** Master/detail layout. The left column holds a Web/Game switch over a 3-column grid of square thumbnails. The right column holds a full-bleed hero image with a dossier panel in the bottom-right corner: serif uppercase title, section, overview, a feature list, and buttons for "Open dossier", "Live site" and "Source". Picking a thumbnail swaps the hero and dossier in place.
- Rejected:
  - **Factions** (big tiles, dim until hover): every tile has the same weight, so nothing leads.
  - **Codex** (section cards, then a list): solid, but puts an extra click before every project. It was the runner-up.
  - **Contracts** (section rail beside a horizontal card deck) and **Abilities** (horizontal filmstrips): the horizontal scroll hides most entries.
  - **Reveal** (one project per screen): too long as a listing. Kept as the candidate template for a single project page.
  - **Terminal** (dense green ledger): too little imagery for the main view. Kept as the candidate treatment for a lower "archive" tier of minor projects.
  - **Vault** (rarity-tier inventory with hover cards): key details only appear on hover, so it fails on touch screens.

## Roster grouping (decided from /proto/work-grouping)

- **Chosen: Armory.** Each discipline's roster is split into its sections, in data order. Each section gets a heading in the heading font (uppercase, 0.06em tracking), with no count beside it. A short last row is filled with empty slots: a 1px `--gray-30` border and one diagonal line, as on Marathon's Armory and Shell Select screens. The number of empty slots follows the column count, 3 on wide screens and 4 below 52rem. The discipline name stays as a visually hidden `h2`.
- Order: by section (type), then the curated JSON order within each section. Not by rarity, and not by date, since the data has no dates.
- Rejected:
  - **Current** (one flat grid): grouping invisible, and the last row ends on an orphan thumbnail.
  - **Contracts** (section sub-tabs that filter the grid): one click before each section and a sideways-scrolling strip on narrow screens. Same failure as Codex.
  - **Split** (Web flagships as tiles, Frontend Mentor and freeCodeCamp as an "Archive" text ledger): kept open as the answer to the "two tiers?" question below, not as the grouping.
  - **Armory without empty slots**: folded into Split during the run; padded rows read as inventory slots, unpadded ones as a broken grid.

## Rarity tiers (decided from /proto/work-tiers)

- **Dropped.** The Work page shows no rarity tiers: no tier field on projects, no tier colour on thumbnails, no tier chip in the dossier. The `--tier-*` tokens stay in `global.css` for InfoCard.
- Why: the game puts its top-left to bottom-right tier gradient on a stable gray plate behind cut-out items. All 52 Work thumbnails are opaque full-frame images, so no treatment carried the colour cleanly.
- Rejected:
  - **Bar** (3px tier bar along the bottom, the placeholder): barely reads and is nothing like the game.
  - **Wash** (gradient over the image): with normal alpha it turns muddy where hues clash. `screen` disappears on light images. `screen` plus `multiply` still can't tint pure white or pure black.
  - **Plate** (image inset on a gray plate carrying the gradient): the most faithful, but it shrinks every thumbnail.
  - **Through** (image blended by luminosity over the gradient plate, colour returns on hover): strips every image's own colour until hover.
  - **Value tag** (solid tier-colour badge top-left, like the game's value tag): not wanted.

## Content facts (from mgsimard.dev's JS bundles)

- There are 52 entries. Web: Standalone 14, Joint Projects 1, Frontend Mentor 12, freeCodeCamp 12. Game: Unreal Engine 5 1, Halo Infinite 4, Tower Unite 5 (including a "Misc" bucket), Roblox Studio 3.
- Fields: title, thumbnail (512×512 webp), label, carouselImages, overview, features[], stack (comma string), description (paragraphs), link, githubRepo. Titles may carry a "(WIP)" suffix.
- Web entries have **no gallery images** but mostly have live and repo links. Game entries have **no links** but 5 to 36 gallery images (1920×1080 to 2560×1440).
- `src/lib/work-projects.json` holds the raw dump, and `src/lib/work.ts` normalises it. Images are hotlinked from `https://mgsimard.dev/assets/...`.

## Open questions for the tuning session

- Web heroes: without a gallery, a web entry's hero falls back to its 512px logo thumbnail, which looks weak at full bleed. Options: real screenshots per web flagship, a treated or blurred thumbnail, or a different hero composition for web.
- Two tiers? A flagship grid on top, plus an "archive" ledger (Terminal-style) for the Frontend Mentor and freeCodeCamp exercises. The name and the split are both undecided.
- What "Open dossier" leads to. The current candidate is a per-project page in the Reveal style.
- Narrow screens: below 52rem the layout stacks with a 4-column grid over a 70dvh viewer. This has not been designed properly.
- Decorative extras (reticle, crosshair grid, cam label): keep or cut. The roster's micro-text footer is cut.
- Motion: the dossier flashes in over 220ms on swap, and roster thumbnails rise in on load.

## Known state

- Never checked visually. Chrome wasn't connected in the first session, so the page has only been confirmed to render with HTTP 200 server-side.
- The prototype has no ui-sdk components yet. The switch and thumbnails are plain `aria-pressed` buttons. Decide which parts become ui-sdk components or **Schema** entries after the design is locked.
- Production-readiness is still deferred: images are hotlinked from mgsimard.dev, the component name "ShellSelect" is a design label rather than a glossary term, and no tests, lint or type checks have run.
- These files are untracked on the `404` branch, next to unrelated uncommitted 404 changes. Move the work to its own branch before going further.
