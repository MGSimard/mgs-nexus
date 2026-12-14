# Page checks sample one page per route shape and template variant

`e2e/pages.spec.ts` used to visit every page in the sitemap. Once Work added a Dossier for each of 52 projects, that was 57 sitemap pages in one test, and the canonical-URL test timed out on Firefox and WebKit. 52 of them come from one template, so most of the visits checked the same thing again.

The canonical URL comes from `pagePath` in `BaseHead`, and `BaseHead.test.ts` covers every case of it with a table. What the browser still has to show is that the build's URL handling (`build.format: "file"`, `trailingSlash: "never"`) gives the URL the sitemap lists. That depends on where a page sits, not on which entry it is. So the canonical test visits the first sitemap URL of each route shape: the path with its last segment replaced by `*`. Today that is `/`, `/*` (Stack), `/work/*`, `/intel/*` and `/intel/references/*`, and Logs posts will be `/logs/*`. A new section or depth gets a new shape and is covered without an edit, and a deleted one drops out.

Accessibility differs by template, and between branches of one template. One route shape can hold several templates (`/work/web` and the Dossiers), so the axe key adds the Astro scope id (`data-astro-cid-*`) on the page's `<main>`, which names the template that styles it. It also adds the template's variant: the spec fetches each sitemap page over HTTP (no browser) and records which of a short list of marks the page shows. For a Dossier these are a carousel ("Capture 1"), a viewer ("View full size"), the hidden "(work in progress)" in the title, Launch, Source, the write-up region and the Ability list. For a reference page they are the panel of credit links, section titles and links beside a section title. axe then runs on the first page of each (route shape, scope id, marks) key, plus the 404 page. Picking from the built pages, not from a hand list, means content edits reshuffle the sample but never break it. A variant no page has yet isn't shipped, so it isn't checked until a page has it.

Each sampled page is its own axe test, so it gets its own time budget and a failure names the page. The spec builds that list as it loads, from the running site: `playwright test` starts the preview server before it loads the specs.

Content that differs per entry is checked when the site builds: `workSubset` in `src/lib/work-markdown.ts` rejects a write-up with a heading other than `##` or a link with no text.

## Considered Options

- **Every page, split into one test per page**: 52 Dossier runs on three engines mostly check the same template again.
- **The whole sample in one axe test**: built first. Its time grew with the sample, and it ran past the 30s timeout on Firefox and WebKit when all three engines ran at once (seen on Playwright 1.65.1).
- **A hand-picked Dossier for each variant**: shorter, but content edits (a project gaining a link or a second capture) would quietly change which variant the pick covers.
- **Reading the variants from frontmatter**: needs the file system in a test, which the lint bans.

## Consequences

- `playwright test --list` doesn't start the server, so it fails on `e2e/pages.spec.ts` unless `pnpm preview --host 127.0.0.1` is already running.
- A template that gains a branch adds the branch's mark to `VARIANT_MARKS` in the same change (testing guide rule 11).
- Two pages share a key, and only the first is checked, with no error, when a mark's markup changes without the list following, or when two templates at the same route shape both render an unstyled `<main>`. `e2e/dossier.spec.ts` pins the capture controls' names, which limits the first.
