# Canonical URLs strip the build-time `.html` suffix

Pages build as flat files (`build.format: "file"`, `trailingSlash: "never"`), so `/about` is served from `about.html`. At build time `Astro.url.pathname` still carries that suffix (`/about.html`, and `/index.html` for the root), so `src/lib/page-path.ts` strips `(/index)?.html`. `BaseHead.astro` uses it for the canonical and `og:url` URLs, which would otherwise disagree with the extensionless URLs the sitemap lists. `SiteNav.astro` uses it to find the current section, which would otherwise go unmarked on a section's own page in the built site.

## Consequences

- The strip is coupled to `build.format`. If the build format changes, revisit the regex in `src/lib/page-path.ts`.
