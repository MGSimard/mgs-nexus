# A Log opens in its archive

Each Log has a permanent URL under `/logs/`. Following a shared link opens the same reader as choosing the Log from the archive, with the current entry marked and the other entries alongside it wherever both fit. Readers can move between Logs without losing their place in the archive, and the URL alone identifies the open Log.

The Map and Menu open the newest published Log in full. When there are no published Logs, `/logs` shows an empty archive and the build omits the redirect. Publication date determines archive order, newest first. Revising a Log leaves its position and its folder-derived URL unchanged. Drafts stay out of the public archive, search results and published pages.

`/logs` redirects to the newest published Log so copying the address always shares the piece on screen. The destination changes with each publication, so the static build adds a temporary 302 rule to the deployed `_redirects` alongside the permanent Work and Intel rules. Cloudflare Workers Static Assets handles the redirect before the browser loads a page.

The document scrolls normally and the archive scrolls independently when both are visible. Searching changes only the archive, even when the open Log drops out of the results. Clearing the query brings its entry back into view. Choosing another Log keeps the query and archive position and starts the new Log at the top unless the link targets a heading. Back and Forward follow the reader's navigation history. The site keeps no record of which Logs a visitor has read.
