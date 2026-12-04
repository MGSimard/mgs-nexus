# The Work tab keeps the selected project in the URL hash

Selecting a project on `/work/web` or `/work/game` writes its id to the hash with `history.replaceState` (`/work/game#deathrun`), and the dossier's Back links there, so Back returns to the project that was open rather than the tab's first. The hash only picks a project, never the tab: tabs stay routes. The server never sees a hash, so the static page is built with the first project selected. A classic inline script in `<head>` marks the page while a hash is present, CSS hides the viewer while it is marked, and the tab's script selects the project, scrolls it into view and removes the mark. You may see an empty viewer for a moment, never the wrong project. A script in `<body>` would not do, because nothing guarantees it runs before the first paint; `<link rel="expect" blocking="render">` would, but its browser support is unconfirmed. This follows ui-sdk's guidance for keeping a selection in the URL, as its Tabs and Accordion docs show.

## Considered Options

- **A route per selection** (`/work/game/deathrun`, prerendered): no flash and no script, but two URLs per project beside its dossier, and a copy of each tab page that needs a canonical tag.
- **`history.back()` from the dossier's Back**: depends on sniffing the referrer. The browser's own Back already restores the tab from the back/forward cache, since Cloudflare's static assets send `max-age=0`, not `no-store`.
- **Leaving Back on the tab's first project**: loses the reader's place in a roster of up to 39.

## Consequences

- A roster view of any project can be linked and shared.
- `replaceState` adds no history entries, so picking ten projects then pressing Back leaves Work.
- No element on a tab page may take a project id as its `id`, or the browser scrolls to it.
