# Links keep their native focus order

Safari skips links on Tab by default and reaches them with Option+Tab. Links on the site keep that native behavior, since Safari's users already know the shortcut.

## Considered Options

- **`tabindex="0"` on links**: makes Tab reach them in WebKit too, but overrides Safari's default on this site only.

## Consequences

- In trials on Windows, Playwright's WebKit moved focus to links with neither Tab nor Option+Tab. A keyboard test presses Tab with its default action stopped, then focuses the link directly (`e2e/hero-nav.spec.ts`). It doesn't check that Tab itself reaches the link.
