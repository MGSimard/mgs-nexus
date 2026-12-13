# Work images live in the repo

Work thumbnails and captures are committed next to the project that uses them, in `src/content/work/<id>/`, and go through `astro:assets` when the site builds. They used to be hotlinked from `https://mgsimard.dev/assets/`, the old site that the Nexus replaces at the same address, so those links would break at launch. In the repo, a wrong path fails the build, images are resized and re-encoded for each slot, and a project's text and images ship in one commit and one deploy. At 285 images and 46 MB of WebP this sits well inside git and inside Cloudflare Workers' static asset limits, and Workers Builds keeps Astro's image cache between builds once its build cache is on.

Images are committed as WebP at about publishing quality, never as PNG or JPEG masters, which are ten to twenty times the size and would stay in the git history forever. Sources go in a gitignored `_inbox/` at the repo root. `pnpm images` writes each one to `_inbox/out/` as WebP at quality 90, width capped at 2560, keeping animation, and skips any input whose output is newer. The owner moves the outputs into the project's folder and deletes the inputs by hand; the script never deletes anything.

Web captures skip `_inbox/`. `pnpm capture open <url>` starts the installed Chrome with a throwaway profile, extensions off and background throttling off; the owner frames the shot in F11 at native 2560×1440. `pnpm capture shoot <id>` takes the visible tab through the debugging port with raw CDP, hides the scrollbar for the shot, writes `src/content/work/<id>/<id>_<n>.webp` at the same quality and width cap, and appends it to the project's `gallery:`. The owner picks which projects get captures, how many and in what order, and the first is the tab's hero. A Dossier shows a carousel for two or more captures, the one capture alone with no controls or autoplay, and the thumbnail on a gridded plate for none.

Each thumbnail is a hand-made square image, not a crop generated from the gallery. Thumbnails are composed emblems: logos, title cards and framed slices of a site, chosen to identify the project on its Discipline's tab.

Intel's references follow the same rules. Height has no cap, because some are tall strips that visitors should be able to save at a readable width. Their images sit in `src/content/intel/references/<id>/`, and `src/content/intel/references.ts` lists every reference, section and image in display order. It is one file, not one per reference as in Work, because a reference has no write-up and the file's order is the page's order. A video is kept as a still.

## Considered Options

- **R2 or another bucket, referenced by URL**: keeps the repo small, but loses the build-time path check and image processing, and adds a second upload step that can fall out of sync with the content. It becomes the right home for video, or if the repo grows past a few hundred megabytes.
- **`public/assets/`**: served as-is, with no resizing and no path check.
- **Thumbnails cropped from the hero capture, with an optional focal point**: most thumbnails are not crops of any capture.
- **Playwright screenshots for web captures**: its emulation forced pages into light mode.
- **Web captures through `_inbox/`**: a manual move per shot, with nothing gained over writing straight into the project.
- **Separate compression settings for thumbnails and captures**: Astro re-encodes every image when it serves it, so a lossless source changes nothing visible.
