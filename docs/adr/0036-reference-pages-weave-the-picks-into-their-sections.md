# Reference pages weave the picks into their sections

A reference's page (`/intel/references/<id>`) is a wall of its images, edge to edge, made to be scanned quickly. Each section is built from blocks: one large image with smaller ones packed beside it, and the large side alternates from block to block. Every block ends on one straight line, so no row leaves a hole.

- **The large images are the section's picks**: the images with a `cover` number in `src/content/intel/references.ts`, lowest first, the same ones References' cover flips through. A section gets one block per pick, but never more than one for every four images. Picks left over go first among the small ones.
- **Images stay in their own section**, so the artist's or project's name and links sit right above the work. A reference whose only section is MISC shows no section title.
- **Works are never cropped, tinted or written over.** A block's rows take the height that makes both sides end together. Images wider than 3.2:1 or taller than 1:2 are letterboxed in a cell of that shape.
- **The large image aims for 52% of the width** and about 2.4 rows of small ones beside it, and is kept near 480px tall at 1600px wide. The gap is 4px. Under `52rem` the large image takes the full width and the small ones sit below it in rows about 110px tall.

`src/lib/woven.ts` works out the layout when the site builds. Every position and size grows in step with the page's width, so each is written as one `calc()` of `cqi` and pixels, and the page needs no layout script and doesn't shift while it loads.

Clicking an image opens the full-size viewer, which keeps the order of `references.ts`.

Chosen from an /emil-prototype run on the reference pages, judged on Marathon: 65 images, four credited sections, and everything from tall portraits to thin strips.

## Considered Options

- **An even grid of thumbnails** (the page before this): nothing stands out, so every image has to be read.
- **Picks on top, the rest small below**: three images filled the first screen, short rows left holes, and the picks lost their artist's name.
- **Picks on the left, the rest on the right**: both in view at once, but the thinnest images shrank to about 39px tall.
- **Rows that shrink down the page**: no sudden drop in size, but the picks lost their section and the section links moved to the top.
- **Everything on one screen, with a large preview on hover**, with or without one image kept large: the fastest scan, but the thumbnails are small and touch gets no preview.
- **Thumbnails steering one large stage**: one large image in view at a time.
- **A sideways strip at full height over a map of the set**: the wheel had to scroll sideways, and the map cropped the works.
- **Flying through the images in depth**: the slowest way to find one image.

## Consequences

- A portrait pick with few images beside it can be taller than the screen.
- The keyboard order follows the blocks, large image first, not the order in `references.ts`.
