# The dev server saves bookmark Snapshots

A bookmark is one URL in `src/content/intel/bookmarks.ts`. While `astro dev` runs, the `save-bookmarks` integration saves a Snapshot of every bookmark that has none, when the server starts listening and each time the list changes. A Snapshot is a folder named after the post's id under `src/content/intel/bookmarks`, holding `snapshot.json` and its images as WebP (ADR-0020), and it is committed with the list. Saving needs no command, and the new card shows in the local preview before the commit.

`src/lib/snapshots.ts` owns Snapshots. `saveMissing` is the only code that contacts X, and only the dev server calls it. `readBookmarks` is what the `bookmarks` collection loads from. The build, `astro sync`, CI and deploys only read, so an outage at X can't block them.

The source is X's public post embed endpoint, which needs no login. It is unofficial and may stop working, which would stop new saves but leave saved bookmarks alone.

A video is kept as a still and marked as a video; no video file is ever written. The still is the frame halfway through the video, because X's own picture is often an almost blank first frame. X gives no length for a GIF, so a GIF keeps X's picture. No bookmark needs a timestamp, but `still: 3.5` takes the frame 3.5 seconds in instead when the halfway one is bad. `still: [null, 2]` names one timestamp per video in the order the card shows them, a quoted post's videos last, and `null` keeps the halfway frame. Changing a timestamp asks X for that post again but replaces only the still; removing it brings the halfway frame back. The frame comes from the `ffmpeg` on the owner's PATH, which reads it straight from X's address for the video. If `ffmpeg` is missing, or the video is shorter than the timestamp, the save fails and says so.

A quoted post is requested on its own, because the copy inside the post that quotes it doesn't say whether X cut it short. Only one level is kept: a post that the quoted post quotes isn't saved. X's `t.co` links in the text are replaced with the addresses they lead to, and the trailing ones to the post's own media or to the quoted post are dropped.

## Considered Options

- **An `ffmpeg` package as a dependency**: a large binary in every install and CI run, for a frame that only the owner's dev server ever takes.
- **Keeping the video's address in the Snapshot**: a new timestamp wouldn't need the post again, but saved files would point at X, and the video usually goes away with its post.

- **Saving at build time**: files fetched during a deploy never return to the repo, so a deleted post would be lost, and every deploy would depend on X.
- **Loading from X on visit**: tells X who visits, and breaks when a post, avatar or image goes away. The old site hotlinked its images, and 9 of its 35 avatars had already broken.
- **A command, like `pnpm images`**: one more step to remember for each bookmark.

## Consequences

- A saved bookmark is never requested again unless its timestamp changes. To save one afresh, delete its folder.
- Everything is fetched and converted before the first file is written, and `snapshot.json` is written last. A folder without it counts as not saved, so an interrupted save is done again.
- A failed save is logged with its URL and tried again at the next start or list change. The dev server keeps running and leaves that card out.
- The build fails and names every bookmark whose Snapshot is missing, every one with an image that is missing or can't be decoded, every one whose timestamp differs from its still's, and every Snapshot that has no bookmark.
- A still taken at a timestamp has the timestamp in its file name, so a new one never shows the browser's cached copy of the old.

## How tests stand in for X

Tests replace the global `fetch` with a fake X that answers the embed endpoint and the image URLs. That is the network boundary, so everything inside it is real: requests, parsing, image conversion and files. Snapshots are written to a throwaway folder and checked with `readBookmarks`, the function the site loads them through, not by inspecting files. `ffmpeg` is the other outside program, and CI doesn't have it, so tests replace `execFile` with a fake that returns a picture for the one frame it knows and nothing for any other. No test contacts X, and no production code exists for the fake. A later feature that makes network calls fakes them at the same place.
