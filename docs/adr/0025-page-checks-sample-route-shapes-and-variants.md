# Page checks sample one page per route shape and template variant

`e2e/pages.spec.ts` used to visit every page in the sitemap. Once Work added a Dossier for each of 52 projects, that was 61 pages in one test, and the canonical-URL test timed out on Firefox and WebKit. Most of those pages come from one template, so most of the visits checked the same thing again.

The canonical URL comes from `pagePath` in `BaseHead`, and `BaseHead.test.ts` covers every case of it with a table. What the browser still has to show is that the build's URL handling (`build.format: "file"`, `trailingSlash: "never"`) gives the URL the sitemap lists. That depends on where a page sits, not on which entry it is. So the canonical test visits the first sitemap URL of each route shape: the path with its last segment replaced by `*` (`/`, `/*`, `/work/*`, `/logs/*`). A new section or depth gets a new shape and is covered without an edit, and a deleted one drops out.

Accessibility can also differ between branches of one template. The axe test adds the template's variant to the key: it fetches each sitemap page over HTTP (no browser) and records which of a short list of marks the page shows. For a Dossier these are a carousel ("Capture 1"), a viewer ("View full size"), "(work in progress)", Launch and Source. axe then runs on the first page of each (route shape, marks) key, plus the 404 page. Picking from the built pages, not from a hand list, means content edits reshuffle the sample but never break it. A variant no page has yet isn't shipped, so it isn't checked until a page has it.

Content that differs per entry is checked when the site builds: `workSubset` in `src/lib/work-markdown.ts` rejects a write-up with a heading other than `###` or a link with no text.

## Considered Options

- **Every page, split into one test per page**: Playwright needs the test list before the server starts, and the sitemap only exists then. Reading `dist/` from the spec would break `mgs-testing/no-source-inspection`, and 52 Dossier runs on three engines mostly check the same template again.
- **A hand-picked Dossier for each variant**: shorter, but content edits (a project gaining a link or a second capture) would quietly change which variant the pick covers.
- **Reading the variants from frontmatter**: needs the file system in a test, which the lint bans.

## Consequences

- A template that gains a branch adds the branch's mark to `VARIANT_MARKS` in the same change (testing guide rule 11). If a mark's label is renamed without updating the list, two variants share a key and one of them stops being checked, with no error. `e2e/dossier.spec.ts` pins the capture controls' names, which limits this.
