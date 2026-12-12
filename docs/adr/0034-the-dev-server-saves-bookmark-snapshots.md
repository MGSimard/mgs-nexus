# The dev server saves bookmark Snapshots

A bookmark is one URL in `src/content/intel/bookmarks.ts`. While `astro dev` runs, the `save-bookmarks` integration saves a Snapshot of every bookmark that has none, when the server starts listening and each time the list changes. A Snapshot is a folder named after the post's id under `src/content/intel/bookmarks`, holding `snapshot.json` and its images as WebP (ADR-0020), and it is committed with the list. Saving needs no command, and the new card shows in the local preview before the commit.

`src/lib/snapshots.ts` owns Snapshots. `saveMissing` is the only code that contacts X, and only the dev server calls it. `readBookmarks` is what the `bookmarks` collection loads from. The build, `astro sync`, CI and deploys only read, so an outage at X can't block them.

The source is X's public post embed endpoint, which needs no login. It is unofficial and may stop working, which would stop new saves but leave saved bookmarks alone.

## Considered Options

- **Saving at build time**: files fetched during a deploy never return to the repo, so a deleted post would be lost, and every deploy would depend on X.
- **Loading from X on visit**: tells X who visits, and breaks when a post, avatar or image goes away. The old site hotlinked its images, and 9 of its 35 avatars had already broken.
- **A command, like `pnpm images`**: one more step to remember for each bookmark.

## Consequences

- A saved bookmark is never requested again. To save one afresh, delete its folder.
- Everything is fetched and converted before the first file is written, and `snapshot.json` is written last. A folder without it counts as not saved, so an interrupted save is done again.
- A failed save is logged with its URL and tried again at the next start or list change. The dev server keeps running and leaves that card out.
- The build fails and names every bookmark whose Snapshot is missing, every one with an image that is missing or can't be decoded, and every Snapshot that has no bookmark.
- A post the module can't keep whole is refused, not saved in part, because a saved Snapshot is never corrected later.

## How tests stand in for X

Tests replace the global `fetch` with a fake X that answers the embed endpoint and the image URLs. That is the network boundary, so everything inside it is real: requests, parsing, image conversion and files. Snapshots are written to a throwaway folder and checked with `readBookmarks`, the function the site loads them through, not by inspecting files. No test contacts X, and no production code exists for the fake. A later feature that makes network calls fakes them at the same place.
