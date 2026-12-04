# Work page: Shell Select design handoff

Shell Select is promoted to the real routes: `src/pages/work/web.astro` and `src/pages/work/game.astro` render `src/components/ShellSelect.astro` with that tab selected, fed by `src/lib/work.ts` (which normalises `src/lib/work-projects.json`). The prototype harness is gone. Delete this note once the design is settled and its decisions are recorded as ADRs and glossary entries.

## How to resume

1. Start the dev server: `astro dev --background`.
2. Open `http://localhost:4321/work/web`.
3. Iterate on `src/components/ShellSelect.astro`. Follow AGENTS.md "Design iteration": make the edit, hand it back, run no checks until the user says the design is settled.

Opening prompt for the new session:

> Read `docs/work-page-handoff.md`. We're tuning the Shell Select layout for the Work page. Start the dev server and screenshot `/work/web`, then wait for my tweaks.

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

## Tab URLs

- The Web and Game tabs are routes: `/work/web` and `/work/game`, each built with its tab selected. They are ui-sdk Tabs with links, following ui-sdk's "Route Tabs" guidance, so switching tabs navigates and a tab can be linked.
- `/work` has no page. It redirects to `/work/web`: a 301 from `public/_redirects` on Cloudflare Workers, and Astro's `redirects` config for the dev server and as a meta-refresh fallback. The site nav's Work link points straight at `/work/web`.
- Chosen for symmetry: both tabs carry their name in the URL. Rejected: `/work` as Web with only `/work/game` (asymmetric); `?tab=` or `#game` (a static page can't read them when it's built, so the page would load on Web and then switch); top-level `/webdev` and `/gamedev` (splits Work into two sections and leaves the nav's Work link without a home).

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

## Open dossier (decided from /proto/dossier)

- **Chosen: Dossier**, a page per project at `/work/<id>` (`src/pages/work/[id].astro`). "Open dossier" links there; Back returns to the project's tab, `/work/web` or `/work/game`. No Esc shortcut. A page over a fullscreen dialog because it gets a URL, so a project can be linked and shared.
- Left column, from Briefing: kicker (number / section / discipline), Maratype title, a meta line (role / stack), overview, ability icons, then the write-up scrolling inside the column, and plates along the bottom: Live site and Source when the project has them, then Back.
- A vertical ticker between the columns repeats the title, from Pack. It scrolls slowly and stops under reduced motion.
- Right column: the Briefing carousel at full height, with no spec rows, since the meta sits on the left. It is ui-sdk's Carousel: it autoplays every 5s while idle, pauses on hover, a hidden tab or out of view, and stops for good once someone pages, uses an indicator or moves focus in. The play toggle restarts it. The selected dash fills as a countdown while it plays. A project with no gallery shows its logo on a gridded plate instead.
- Rejected:
  - **Briefing** (fullscreen dialog, spec rows under the gallery): right look, but no URL, and the spec rows repeated the meta and shrank the gallery. Its text column and carousel live on in Dossier.
  - **Expand** (dossier card grows over the viewer, Brief/Gallery tabs, roster stays live): reading is boxed into the viewer column, a nested scroll on phones, and no URL.
  - **Page** (Reveal-style article: full-bleed hero, sticky spec column, capture grid): reads well but loses the game-menu feel, and web heroes are still just a logo.
  - **Pack** (roster column becomes the pack detail, captures as an item grid driving the viewer): its ticker lives on in Dossier, but small item tiles undersell 16:9 captures.
  - **Transmission** (black CRT takeover, captures on an orbit, write-up as stepped subtitles): memorable, but chopping the write-up into captions makes it impossible to skim.
  - **Perimeter** (acid-green inverted poster with nested-rectangle zoom): the loudest option, but a light screen on a dark site, and captures only show colour on hover.
- Motion is stripped for now apart from the ticker: the selected dash is solid instead of a countdown, and there is no page entrance or hover/press transition. Add it back in a dedicated motion pass.
- Still to settle when the design is tuned: the 5s interval, 36 indicators on one row, and a view transition morphing the Work hero into the dossier (needs `@view-transition` site-wide). Back lands on the tab's first project, not the one that was open.

## Content facts (from mgsimard.dev's JS bundles)

- There are 52 entries. Web: Standalone 14, Joint Projects 1, Frontend Mentor 12, freeCodeCamp 12. Game: Unreal Engine 5 1, Halo Infinite 4, Tower Unite 5 (including a "Misc" bucket), Roblox Studio 3.
- Fields: title, thumbnail (512×512 webp), label, carouselImages, overview, features[], stack (comma string), description (paragraphs), link, githubRepo. Titles may carry a "(WIP)" suffix.
- Web entries have **no gallery images** but mostly have live and repo links. Game entries have **no links** but 5 to 36 gallery images (1920×1080 to 2560×1440).
- `src/lib/work-projects.json` holds the raw dump, and `src/lib/work.ts` normalises it. Images are hotlinked from `https://mgsimard.dev/assets/...`.

## Open questions for the tuning session

- Web heroes: without a gallery, a web entry's hero falls back to its 512px logo thumbnail, which looks weak at full bleed. Options: real screenshots per web flagship, a treated or blurred thumbnail, or a different hero composition for web.
- Two tiers? A flagship grid on top, plus an "archive" ledger (Terminal-style) for the Frontend Mentor and freeCodeCamp exercises. The name and the split are both undecided.
- Narrow screens: below 52rem the layout stacks with a 4-column grid over a 70dvh viewer. This has not been designed properly.
- Decorative extras are cut: the reticle, the cam label, the dark fade and the grid over the hero. The grid went because in the references that styling is baked into the game's images, not drawn over them. The roster's micro-text footer is cut.
- Motion: the dossier flashes in over 220ms on swap, and roster thumbnails rise in on load.

## Known state

- Never checked visually. Chrome wasn't connected in the first session, so the page has only been confirmed to render with HTTP 200 server-side.
- The prototype has no ui-sdk components yet. The switch and thumbnails are plain `aria-pressed` buttons. Decide which parts become ui-sdk components or **Schema** entries after the design is locked.
- Production-readiness is still deferred: images are hotlinked from mgsimard.dev, the component name "ShellSelect" is a design label rather than a glossary term, and no tests, lint or type checks have run.
- These files are untracked on the `404` branch, next to unrelated uncommitted 404 changes. Move the work to its own branch before going further.
