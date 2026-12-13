---
status: superseded in part by ADR-0038 (the frame, the rail, the page header and its count) and ADR-0039 (how a Bookmarks card looks); what Resources, Bookmarks and References show stands
---

# Intel pages share one fixed frame

Resources, Bookmarks and References use the same frame. On wide screens it fills the window: a left rail holds the page switch and, on Resources and Bookmarks, the filter, and only the panel beside it scrolls. The panel is headed by the page's name and how many items it lists. On narrow screens the rail stacks above the panel and the document scrolls.

- **Resources** is a list of compact rows showing the link's title and, in an aligned column beside it, its tags as plain grey text. Untagged rows leave the column empty. On narrow screens the tags sit under the title. The whole row is the link, and the tags aren't clickable. Links with a `favorite` number in `src/content/intel/links.ts` come first, lowest number on top, with a star after the title; ties and the rest keep the saved order.
- **Bookmarks** is a wall of post cards. Each card shows its images edge to edge on top, then the author, the whole saved text and the date, with nothing cut or behind a click. The whole card is one link to the post on X, so addresses inside the text are shortened plain text, and a still from a video isn't marked as one. A card takes its colour from its first image, or the quoted post's when it has none: the strongest hue at a fixed lightness, so the text stays readable on every card, and grey when the image has no clear colour. `src/lib/tint.ts` works it out when the collection loads. A script puts each card in the shortest column, so the saved order reads left to right; without scripts the cards fall back to CSS columns, which read top to bottom.
- **References** is a grid of eight covers on one screen, four across on wide screens and two on narrow ones. Each cover is one link to the reference's page and shows one whole work above the reference's name. Moving the mouse sideways over a cover, or swiping across it, flips through up to nine works, with a bar on top marking the place and the section's title crediting the work on show. Nothing else on the page moves, and leaving the cover puts the first work back. Keyboard focus shows the first four works together. The works are the artists', so they're never cropped, tinted or written over, and names stay in the site's serif instead of imitating a logo. In `src/content/intel/references.ts`, `ground` and `ink` are the cover's colours, picked by hand from the reference's own work, and an image's `cover` number puts it on the cover, lowest first. The other works load once the pointer or focus enters the grid.

The page header carried a count, "N items", until ADR-0037 retired it.

## Considered Options

- **Full-width bands, the current page open in red**: the bands take height from the content on every page.
- **A list with a reading pane**: a Resources link has only a title and tags to show there, and on References the pane showed every image and then linked to a page with the same images.
- **References as large image tiles**: too big, and the names were hard to pick out on top of the images.
- **References as captioned cards or as rows of thumbnails**: the plain list of names was chosen over both at the time.
- **References as a list of names with four images beside it**: the names said nothing about the work until pointed at, and the preview cropped it.
- **References as a shelf of coloured spines, one open**: seven of the eight references were only a colour and a name.
- **References covers that spread over their row on hover**: the works landed above other people's names, and covering those names hid three references.
- **References covers that grow while the rest shrink**: the whole grid moved at every change.
- **References covers in a row under a large stage**: the covers were small and one reference was always open.
- **References as strips, bespoke sleeves, a wall of posters, a 3D rack or a record bin**: the plain grid of covers was chosen over all of them.
- **Resources tags as bordered cells that filter the list**: the busiest look, with a Tab stop for every tag and a near miss opening the link.
- **Resources links grouped under their main tag**: it loses the saved order and needs a main tag for every link.
- **Resources tags only in the filter**: the list doesn't show which tags a link has.
- **Bookmarks as image tiles opening a dialog, or as cards cut to five lines with "Show all"**: more posts on screen, but too small to see and half of each post was hidden.
- **Bookmarks with the post's first line as a headline**: images cropped hard and casual posts got oversized titles.
- **Bookmarks cards all grey, bordered black or light**: the image colour was chosen over all three.
- **Bookmarks with the author's name on the image, or posts with several images two columns wide**: the plain layout was chosen over both.
