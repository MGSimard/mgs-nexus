# Work page: Shell Select design handoff

Shell Select is promoted to the real routes: `src/pages/work/web.astro` and `src/pages/work/game.astro` render `src/components/ShellSelect.astro` with that tab selected, fed by `src/lib/work.ts` (which reads the `work` content collection in `src/content/work/`). The prototype harness is gone. Delete this note once the design is settled and its decisions are recorded as ADRs and glossary entries.

## How to resume

1. Start the dev server: `astro dev --background`.
2. Open `http://localhost:4321/work/web`.
3. Iterate on `src/components/ShellSelect.astro`. Follow AGENTS.md "Design iteration": make the edit, hand it back, run no checks until the user says the design is settled.

A dev server started before `src/content.config.ts` existed has no `work` collection and fails with "platforms.json lists … but … doesn't exist" for every project. Restart it.

Opening prompt for the next session:

> Read `docs/work-page-handoff.md`, GLOSSARY.md's Work terms, ADR-0014, ADR-0020 and ADR-0024. Close phase 10's open item, the notch (`viewport-fit=cover`), checking the header on a notched phone first, then run phase 11 with me. Start the dev server with `astro dev --background` and follow AGENTS.md "Design iteration".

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

- **Chosen: Armory.** Each discipline's roster is split into its sections, in data order. Each section gets a heading in Geist Mono at 600, 1rem (uppercase, 0.06em tracking, `--gray-56`), with no count beside it. A short last row is filled with empty slots: a 1px `--gray-30` border and one diagonal line over the site background, so the WIP watermark doesn't show through, as on Marathon's Armory and Shell Select screens. The number of empty slots follows the column count, 3 on wide screens and 4 below 52rem. The discipline name stays as a visually hidden `h2`.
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
- Left column, from Briefing: kicker (section / discipline), Maratype title, a meta line (role / stack), overview, ability icons, then the write-up scrolling inside the column, and plates along the bottom: Live site and Source when the project has them, then Back.
- A vertical ticker between the columns repeats the title, from Pack. It scrolls slowly and stops under reduced motion.
- Right column: the Briefing carousel at full height, with no spec rows, since the meta sits on the left. It is ui-sdk's Carousel: it autoplays every 5s while idle, pauses on hover, a hidden tab or out of view, and stops for good once someone pages, uses an indicator or moves focus in. The play toggle restarts it. The selected dash is solid; it never counts down (phase 6). A project with no gallery shows its logo on a gridded plate instead.
- Rejected:
  - **Briefing** (fullscreen dialog, spec rows under the gallery): right look, but no URL, and the spec rows repeated the meta and shrank the gallery. Its text column and carousel live on in Dossier.
  - **Expand** (dossier card grows over the viewer, Brief/Gallery tabs, roster stays live): reading is boxed into the viewer column, a nested scroll on phones, and no URL.
  - **Page** (Reveal-style article: full-bleed hero, sticky spec column, capture grid): reads well but loses the game-menu feel, and web heroes are still just a logo.
  - **Pack** (roster column becomes the pack detail, captures as an item grid driving the viewer): its ticker lives on in Dossier, but small item tiles undersell 16:9 captures.
  - **Transmission** (black CRT takeover, captures on an orbit, write-up as stepped subtitles): memorable, but chopping the write-up into captions makes it impossible to skim.
  - **Perimeter** (acid-green inverted poster with nested-rectangle zoom): the loudest option, but a light screen on a dark site, and captures only show colour on hover.
- Motion is stripped for now apart from the ticker: there is no page entrance or hover/press transition. Add it back in a dedicated motion pass.
- Still to settle when the design is tuned: a view transition morphing the Work hero into the dossier (needs `@view-transition` site-wide).

## Phases still to run

Each one is guaranteed to happen. Sharpen them by grilling first. Mobile comes last, once what each view shows is settled.

1. ~~**Project data format.**~~ Done: a `work` content collection ordered by `src/content/work/platforms.json`, with images in the repo (ADR-0019, ADR-0020).
2. ~~**Dossier content and presentation.**~~ Done:
   - Title in the serif (Maratype is only for the MGSIMARD wordmark, ADR-0021). Under it, Discipline / Platform: "Game Development / Halo Infinite Forge". Then overview, Abilities and write-up.
   - Badges are gone. A project is WIP or not (`wip: true`), shown as a static watermark of "WIP" rows across the dossier's background (ADR-0023), with a visually hidden "(work in progress)" in the title. Remake is no longer marked: the write-up discloses it. Tuned in phase 4; it must never move.
   - Standalone is renamed **Personal**. "Solo" was rejected because a solo project can still be paid work.
   - Abilities are a closed set, and the schema accepts only names with an icon: Level Design, Environmental Art, Scripting, 3D Modeling, Design, Frontend, Fullstack, Data Visualization (added in phase 3). Graphic Design was folded into Design, which covers UI and assets alike. Fullstack includes Frontend, so a project lists one or the other. Every web project's Abilities are blank until phase 3, and an empty list renders nothing.
   - The link button reads "Launch ↗" for every project. Source stays.
   - The summary panel on the tab pages mirrors the dossier head, minus the write-up and gallery.
   - The selected project lives in the URL hash, and Back returns to it (ADR-0022).
   - The carousel keeps its 5s interval and one row of dashes. Revisit in phase 3 if it reads badly.

3. ~~**Fill in web Abilities.**~~ Done: every web project has its Abilities, and Data Visualization was added for the three D3 projects. Originally: go project by project through the 39 web projects with the owner, picking from Design, Frontend and Fullstack, or adding a new Ability with its icon first. The old feature lists ("Tier List Creator", "Interactive World Map") were dropped from the data; work them into each write-up as needed. Their text is in git history before this change.
4. ~~**Polish, view by view:**~~ Done: `/work/web`, then `/work/game`, then the dossier.
   - `/work/web` settled. A project with no gallery shows its thumbnail centred on the dossier's gridded plate instead of stretched full bleed; the summary panel may cover it. Roster thumbnails are no longer dimmed: only the border and check tab mark the selection. The summary panel and roster scrolling stay as they were. Contrast failures (section headings, Discipline / Platform line, tab counts, footer) are accepted for now.
   - `/work/game` settled. The tab pages no longer show the WIP watermark or the hidden "(work in progress)"; only the dossier does (ADR-0023). The viewer has square corners on both tabs. Terminal's first capture was cropped by 4px to drop the Unreal editor's yellow selection border.
   - Dossier settled. Back is always the secondary plate; Launch is the only primary. The WIP watermark was tuned with an /emil-prototype run on a live dossier: Rows kept at 4.6vmax, −30°, no row gap, 2% fill and 3% outline; Stamp and Ledger rejected (ADR-0023). Checks after phase 4: format, all lints, types, 94 unit tests and the build pass. axe finds only colour contrast on Work pages (ticker, meta line, tab counts, pager count, footer), accepted for now. The canonical-URL e2e test timed out once on Firefox under the full suite and passes on its own.
5. ~~**Icon-only buttons.**~~ Done. Button has an `icon` Variant: outline glyphs from `src/lib/ui-icons.ts` at 1.25rem with 1-unit strokes on a 3.5rem × 2.125rem `--gray-24` plate that flips to `--gray-69` on hover and focus. Its hit area is the plate, with no extension. `label` names it, and `bare` drops `<ui-button>` inside a ui-sdk part. The carousel's play/pause, previous and next use it (ADR-0024). Rejected: Current, Pixel, Chevron and Solid glyphs. The height was tuned by the owner against a GIMP measurement of the game (about 43–44px at 125% scaling). The header tabs are 2.4rem; the game's nav buttons measure 48px in GIMP, which matches. Checks after phase 5: format, all lints, types, 94 unit tests and the build pass; `e2e/dossier.spec.ts` covers the play toggle's name and paging on all three engines. The axe test still fails only on the accepted contrast issues (footer first).
6. ~~**Pagination meter.**~~ Done. The carousel's indicators stay inline in `src/pages/work/[id].astro`: not a component, since nothing else uses them.
   - The "01 / 13" count is gone. The dashes already show where you are, and the page isn't a data table.
   - Every capture gets a dash, as on Marathon's licence screen. They sit in one row, aligned left and inset 1rem from the frame's edge, which stays steadier than centring when there are many. Inactive dashes shrink equally to fit; the selected one keeps its full length (about 2.5×). Each dash's hit area fills the row's height and half the gap on each side. The size, gap and radius are `--dash*` custom properties on `.dashes`, tuned by the owner.
   - Colours come from the owner's early design notes (`--pagination-active` and `--pagination-idle` in commit `4bc2ab7`): `--gray-98` selected, `--gray-50` idle (the note's `--gray-51` was folded into `--gray-50`).
   - No countdown: the selected dash stays solid while the carousel plays.
   - Below 60rem the dashes stay hidden until phase 10.
   - The Web and Game tabs on `/work/<tab>` square off the corners where they meet.
   - Rejected: a sliding strip of fixed-width dashes moved by `--carousel-progress`, and capping the dashes above a count, both in favour of the reference's shrink-to-fit.
   - Checks after phase 6: format, all lints, types, 94 unit tests and the build pass. `e2e/dossier.spec.ts` now checks the selected indicator in place of the count, and fails when Next is unwired. The axe test still fails only on the accepted contrast issues (footer first). The canonical-URL test now times out on Firefox and WebKit even when run alone: it visits all 61 pages in one 30s test and runs out at `/work/station-58`.
7. ~~**Web and game share one shape.**~~ Done. Web projects get a multi-image gallery like game projects, with higher-resolution captures replacing the 512px logo as their hero.
   - Decided: captures are shot from the live site (or a local dev server when its API is dead) in a Chrome window the owner frames in F11 at native 2560×1440, then written straight to `src/content/work/<id>/<id>_<n>.webp` (quality 90, long side capped at 2560) and appended to `gallery:`. No `_inbox/` step. `pnpm capture open <url>` starts that window (installed Chrome, throwaway profile, extensions off, background throttling off); `pnpm capture shoot <id>` takes the visible tab through the debugging port with raw CDP, not Playwright, whose emulation forced light mode. Recorded in ADR-0020.
   - Decided: the owner picks which projects get captures and how many. Roster thumbnails stay as logos. The gridded logo plate stays for any project with an empty gallery. A project with one capture shows it with no dashes, controls or autoplay.
   - Done: captures for all 14 Personal projects (portfolio-v4 5, mgs-recs 2, simdraft 1, myth-war-archive-v2 4, mdpvss 3, sonata 1, emerald 2, nextgen 2, vertexblog 2, vertexdb 3, wuwatools 4, lolmh-next 2, myth-war-archive-legacy 4, rok-site-template 1). portfolio-v4 was shot from mgsimard.dev before the Nexus replaces it; its link stays `null`.
   - Skipped: rogue-legacy (the live rogue.no is a different version; covered later with its write-up). The 24 Frontend Mentor and freeCodeCamp exercises stay on the logo plate for now.
   - Decided: every capture stays as the owner shot it, including `mdpvss_3`, `emerald_2` (French), `vertexdb_3` (light), `vertexdb_1` (loading screen, also the tab hero) and `portfolio-v4_5` (light). Don't propose reshooting, dropping or reordering them.
   - Code: the tab hero already uses the first capture when there is one (`hero()` in `src/lib/work.ts`, 1920 wide in `ShellSelect.astro`). The dossier in `src/pages/work/[id].astro` branches on the capture count: `n > 1` keeps the carousel, `n === 1` (simdraft, sonata, rok-site-template) renders the capture in a plain `.media > .frame`, and `n === 0` keeps the logo plate.
   - Checks after phase 7: format, all lints, types, 94 unit tests and the build pass. `e2e/dossier.spec.ts` checks that a one-capture dossier (simdraft) shows the capture with no slideshow controls; it fails when that project falls back to the carousel. `scripts/capture.ts` has no test, since it drives a live Chrome window. The axe test still fails only on the accepted footer contrast, and the canonical-URL test still times out on Firefox.
8. ~~**ui-sdk pass.**~~ Done. ui-sdk is upgraded from beta.13 to beta.24, and `.claude/skills/ui-sdk` is refreshed from the copy in `@ui-sdk/core/skills`.
   - The roster is a ui-sdk Listbox per tab, `orientation="horizontal"`, with each section a `ui-listbox-group` whose label replaces the `h3`. It is one Tab stop; Left and Right move in reading order and select as they go, swapping the hero and writing the hash. Typing finds a project by title. Enter opens the focused project's dossier; a click only selects. Empty slots stay inside each group, hidden from screen readers. Rejected: a custom 2-D grid on `createGridFocus` (ragged rows across sections, a new component to build), Toggle Group (pressed buttons, not a choice), and keeping one Tab stop per thumbnail.
   - The summary panel's Launch and Source are `Button tone="secondary"`, centred like Open dossier.
   - The Web and Game tabs read "Web, 39 projects": the count carries a visually hidden " projects".
   - Dossier carousel: the capture alt is "Title capture", since ui-sdk already names each slide by position. The first dash shows as selected before the script runs. Two-capture galleries keep `loop`; beta.24 warns in development that two slides are too few to go round, accepted over dropping `loop`, which would leave Previous and Next `aria-disabled` at the ends (ADR-0014).
   - Layer order stays as ADR-0002 has it, with `reset` before `ui-sdk`, even though the refreshed skill says to import `@ui-sdk/core/layer.css` first. Rendering every page and open popup under both orders gave identical computed styles, so the choice is about principle: the reset never overrides ui-sdk.
   - Issue #17 (Scroll Area) stays parked.
   - Checks after phase 8: format, all lints, types, 94 unit tests and the build pass. `e2e/work.spec.ts` covers the roster driving the panel and hash, Enter opening the dossier, and a hash selecting its project on load; each test fails when its wiring is removed. axe finds nothing but colour contrast on the Work pages. The axe test still fails only on the accepted footer contrast, and the canonical-URL test still times out.
9. ~~**Carousel image fit.**~~ Done. Decided from an /emil-prototype run on live dossiers.
   - Why: every capture is 16:9 (Terminal about 1.84:1), but at the owner's 2048×1066 window the dossier frame is about 1.32:1, so `cover` cut about 26% of each capture's width, often a web site's sidebar or nav.
   - **Chosen: Blur.** The frame keeps its size. Each capture shows whole (`max-width` and `max-height` at 100%, hairline on the image itself) over a blurred, darkened copy of itself: a 480px `.blur` image, `object-fit: cover`, `blur(40px) brightness(0.45) saturate(1.2)`, scaled 1.2. The one-capture frame does the same. The logo plate is unchanged.
   - **Chosen: a viewer.** A ui-sdk Dialog (`#viewer`) over a 96% `--gray-19` backdrop, holding the captures uncropped at up to 2560px, with the dashes, Previous, Next and Close in a bar under them. It opens from an expand icon button (`ui-dialog-trigger for="viewer"` around a `Button variant="icon" bare`), after Next in `.controls`, or under the frame for one capture, and from a click on a capture (`cursor: zoom-in`, through `api.open()`, so slides stay groups and not buttons). Focus starts in the viewer's slides so arrow keys page, and returns to the expand button on close. A logo-only dossier has no viewer.
   - Sync: the viewer opens on the dossier's capture and the dossier moves to the last one viewed on close. Opening pauses autoplay for good. ui-sdk ignores a page set while the dialog is hidden and `setPage` animates with a spring, so the viewer's carousel lives in a `<template>` and is stamped fresh with `default-page` on each open, following ui-sdk's "Thumbnails" pattern of two carousels sharing a page.
   - New glyphs in `ui-icons.ts`: `expand` (four outlined corner blocks) and `close` (an outlined X), drawn to ADR-0024's grid.
   - Below 60rem the viewer's dashes hide with the dossier's, until phase 10. The tab-page hero stays `cover`: it's a backdrop.
   - Rejected: **Cover** (today's crop); **16:9 Frame** (the frame takes the capture's shape, top-aligned, leaving about 215px of the column empty); **Plate** (uncropped on the gridded logo plate, but the side bars read as a misfit).
   - Checks after phase 9: format, all lints, types, 94 unit tests and the build pass. `e2e/dossier.spec.ts` gains two tests on all three engines: the viewer opens on the dossier's capture and hands back the one last viewed, with focus back on the expand button (fails without `default-page` or without the hand-back); and a click on a capture opens the viewer and stops the slideshow (fails without the click handler or without `pause()`). The one-capture test still holds: the blur copy has empty alt and the viewer's copy is hidden until opened. axe finds nothing but colour contrast on a dossier with the viewer closed or open. The full suite still fails only as before: axe on the footer contrast and the canonical-URL timeout on Firefox and WebKit.
10. **Mobile.** Make each view responsive, with an /emil-prototype run per view, in this order: tab page, Dossier, viewer.
    - Settled in the grilling: build the Dossier's order (head first, or media first) and its plates (one sticky row of compact plates, or Launch and Source in the head with only Back sticky) as prototype variants; Back stays the secondary display plate. The carousel's dashes come back below 60rem, shrinking to fit, and Play, Previous, Next and Expand stay in one row under the frame. The viewer stays a full-screen Dialog with its bar at the bottom, padded for the safe area, and no pinch-zoom. The ticker stays hidden below 60rem. The breakpoints stay at 52rem (tab page) and 60rem (Dossier); add a short-landscape rule (`height < 30rem`) only if 844×390 breaks. Check at 360, 390 and 430 wide, plus 844×390.
    - **Tab page, decided from two /emil-prototype rounds on the live page: Sheet.** Below 52rem the roster is the page. A tap on a thumbnail selects it and opens the summary as a ui-sdk Dialog with `presentation="sheet"` (`ui-dialog.summary` in `ShellSelect.astro`). The script moves the `.viewer` into the sheet below 52rem and back beside the roster above it, closing the sheet as the window widens. The sheet holds the hero at 16:9 (a logo-only project's thumbnail sits centred on the gridded plate), then the full summary: title, Discipline / Platform, overview, Abilities, Open dossier, Launch and Source. It has a grip line, an icon Close in the top-right corner, a 60% black backdrop, the top corners rounded at 0.75rem, at most 88dvh tall, and scrolls inside. Arrow keys still only select, and Enter still opens the Dossier. A hash on load selects its project without opening the sheet, so Back from a Dossier lands on the roster.
    - Rejected in round 1: **Current** (the summary below the whole roster, so a tap changes something off screen); **Direct** (a tap opens the Dossier, titles under 3-column thumbnails; the fastest, but it drops the preview); **Pinned** (hero and compact bar pinned at 34dvh over a scrolling roster; about 1½ rows of roster show); **Inline** (the summary opens under the selected row inside the Listbox, about 600px tall on web projects, and moves with every arrow key).
    - Rejected in round 2, riffing on Sheet: **Peek** (a docked bar with the selected project and Open dossier, which opens the sheet when tapped or swiped up; a permanent 76px bar); **Browse** (a compact sheet with Previous/Next project and a swipe on the hero; it jumps in height between projects and drops Abilities); **Takeover** (a full-screen dialog with the summary card over a full-bleed hero, so on long overviews the card hides the image).
    - **Dossier below 60rem, decided from /emil-prototype rounds on live dossiers: Split.** The media pager is one column: the dashes come back, shrinking to fit, with Play, Previous, Next and Expand right-aligned in a row under them. `.foot` becomes a bar pinned to the bottom, full bleed, with a `--gray-30` top border, a `--gray-17` background and the bottom safe area in its padding. `.plates` is hidden; the bar (`.bar` in `[id].astro`) holds icon-only `Button variant="icon"` links at their own 3.5rem × 2.125rem on the `--gray-24` tile, with no primary tone. Back sits on the left; Source then Launch sit on the right, each only when the project has it. A `::before` with a negative block inset makes each tap target 44px tall without changing the button's size. Labels: "Back", "Source on GitHub", and "Launch site" or "Launch game" by discipline.
    - New glyphs in `ui-icons.ts`, on ADR-0024's grid: `back` (a hooked U-turn arrow; a plain left arrow read like a hotkey hint), `web` (a browser window with an arrow pointing out, Launch on web projects), `game` (an angular gamepad, Launch on game projects) and `source` (an angular outlined take on GitHub's Octocat).
    - Rejected in earlier rounds: Current, Split (an earlier layout of the same name), Cover Row, Cover Split, Row, Reveal, Hide, Top, Column, Hint, Plate, Cells and Ledger. Rejected icon layouts in the last round: **Tiles** (the buttons spread across the bar, Launch in the middle) and **Lead** (Split with Launch as a white `--gray-94` tile); also Launch before Source, and stretching the buttons to fill the bar or to 2.75rem tall.
    - **Viewer below 60rem, decided from two /emil-prototype rounds on live dossiers: Edge, without the bar.** The `#viewer` Dialog fills the screen with no padding. The capture sits centered, with the dashes centered right under it on a 2.75rem (44px) row; they shrink to fit as on the Dossier. Close is the only button, in the top-right corner, inset 0.5rem plus the top and right safe areas, with a `::before` making its tap target 44px tall. Previous and Next are hidden: a tap on the left or right third of the capture pages through `api.previous()` and `api.next()`, a tap in the middle does nothing, and swipes, dashes and arrow keys still page. The viewer's top padding reserves Close's row, and the slide fix below keeps the capture whole above the dashes, also at 844×390. Close stays last in the DOM, after the dashes, so Tab order is unchanged from desktop. No pinch-zoom. The bottom bar settled in the grilling was dropped by the owner once Edge was chosen.
    - Fixed at every width: the viewer cropped captures whenever its frame was shorter than the capture (1006px of image in a 900px frame at 1920×1000), because the image's `max-height: 100%` resolved against an `auto` grid row. `.viewer-slide` now has `grid-template: minmax(0, 1fr) / minmax(0, 1fr)`.
    - The viewer's dashes did show below 60rem: the phase 6 hide rule had already gone, and nothing targeted `.viewer .dashes`. Beside three buttons, Terminal's 13 dashes shrank to slivers.
    - Rejected in round 1: **Current** (dashes, Previous, Next and Close in one row; the dashes become slivers, and the capture was cropped); **Stack** (an opaque Dossier-style bar, dashes on their own row; 83px tall, 21% of the height at 844×390); **Immersive** (the same bar over the capture, hidden by a tap; nothing shows how to get it back); **Scroll** (every capture in one vertical feed; no capture fits whole in landscape, and it breaks from the desktop viewer). **Swipe** (Close and the dashes in one row, no Previous or Next) won round 1 and was riffed on.
    - Rejected in round 2, riffing on Swipe: **Swipe** itself (nothing shows that you can swipe); **Bare** (Swipe with the tap-to-hide bar); **Peek** (neighbours shown about 22px at each edge, dimmed; captures 16% narrower, and an end capture of a two-capture gallery can't be centered); **Nudge** (the captures slide 3.5rem and back on each open; repeats every time, and reduced motion gets no hint).
    - Checks after phase 10: format, all lints, types, 98 unit tests and the build pass. The editor's "does not exist on type 'never'" errors on `[id].astro` are stale: `tsc --runExternalCode` checks `.astro` files (a planted error fails it) and passes on the real file. `e2e/dossier.spec.ts` gains three tests: on a phone, Back, Source and Launch stay in view at the bottom (fails without the sticky `.foot`); a tap on either side of the viewer's capture pages and a middle tap doesn't (fails without the paging, or when a middle tap pages); and in a 1280×620 window the viewer shows the whole capture (fails without the slide fix, at 76% in view). A height cap on the phone viewer's capture was dropped as dead: the layout was identical without it on all three engines. The dossier spec passed on all three engines before that cleanup; the full suite was left to CI, since running it locally overloaded the owner's machine.
    - Open: `BaseHead.astro` has no `viewport-fit=cover`, so `env(safe-area-inset-*)` is 0 and neither the Dossier bar nor the viewer's Close clears the notch or home indicator yet. A site-wide change; check the header on a notched phone before adding it.
11. **Write-ups.** Last, after mobile, the owner cleans up the write-ups: work in the old feature lists where useful (text in `ce537cd`, the `abilities` field), and say MP Shop and Quindecim are recreations. Leave the write-ups alone until then.

## Content facts (from mgsimard.dev's JS bundles)

- There are 52 entries. Web: Standalone 14, Joint Projects 1, Frontend Mentor 12, freeCodeCamp 12. Game: Unreal Engine 5 1, Halo Infinite 4, Tower Unite 5 (including a "Misc" bucket), Roblox Studio 3.
- Fields: title, thumbnail (512×512 webp), label, carouselImages, overview, features[], stack (comma string), description (paragraphs), link, githubRepo. Titles may carry a "(WIP)" suffix.
- Web entries have **no gallery images** but mostly have live and repo links. Game entries have **no links** but 5 to 36 gallery images (1920×1080 to 2560×1440).
- The raw dump was migrated into `src/content/work/` and deleted. Images were downloaded from `https://mgsimard.dev/assets/...` into each project's folder.

## Open questions for the tuning session

- Web heroes: until phase 7 brings captures, a web entry's hero is its thumbnail on the gridded plate.
- Two tiers? A flagship grid on top, plus an "archive" ledger (Terminal-style) for the Frontend Mentor and freeCodeCamp exercises. The name and the split are both undecided.
- Narrow screens: the tab page (Sheet), the Dossier (Split) and the viewer (Edge) are settled in phase 10. Only the notch is open.
- Decorative extras are cut: the reticle, the cam label, the dark fade and the grid over the hero. The grid went because in the references that styling is baked into the game's images, not drawn over them. The roster's micro-text footer is cut.
- Motion: the dossier flashes in over 220ms on swap, and roster thumbnails rise in on load.
- Motion: on the tab pages, fade the hero in over its blurred copy once it has decoded: `opacity` 0 to 1 over about 200ms `ease-out`, with the blurred copy kept until the fade ends so the plate doesn't show through. Hiding the old hero stays instant, a cached hero swaps with no fade (arrowing through the roster mustn't animate), and reduced motion gets none.

## Known state

- The component name "ShellSelect" is a design label rather than a glossary term.
- Phase 1 passed `pnpm check`, all lints, formatting and the unit tests, and `pnpm build` succeeds. A cold build takes about 60s while sharp generates 859 image sizes, and about 10s once they're cached.
- `e2e/pages.spec.ts`: axe no longer checks colour contrast (ADR-0026), so the ticker, footer and tab counts no longer fail it. Before phase 10, the canonical-URL check timed out on Firefox and WebKit, since it visits every page in one test; it now samples pages by route shape and template variant (ADR-0025).
- Work happens on the `work` branch (PR #16). Phases 1 to 10 are committed and pushed; each phase lists its checks above. Still without an e2e test: Back returning to the selected project (ADR-0022), the WIP watermark and its hidden "(work in progress)", and Launch showing only with a link.
- MP Shop's and Quindecim's write-ups don't yet say they're recreations; the other four former Remakes seem to.
- A placeholder footer (`src/components/SiteFooter.astro`) sits on every page with the Header. `main` grows to fill the space, so every page using `PageLayout` puts its content in one `main`. Full-height views use `--main-height`.
- Issue #17: a reusable scroll container on ui-sdk Scroll Area, parked until the scrollbar work.
