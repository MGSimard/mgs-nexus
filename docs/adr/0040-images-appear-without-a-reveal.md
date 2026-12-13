# Images appear without a reveal

Images on the site show as soon as they are loaded. A block-by-block reveal, where an image arrived as coarse pixels and sharpened in about half a second, was built and tried in three places, then removed from all of them.

What stays is the Work hero's loading state. Until a hero has loaded, its 24px copy stands in for it, drawn as hard pixels where it used to be blurred. It adds no wait, since it is only seen while there is something to wait for.

## Considered Options

- **The reveal on Bookmarks' cards, as they scroll into view**: people find a saved post by its picture, and scrolling quickly met each row as blocks. It also played on cards brought up by a search.
- **On Bookmarks' first screen only**: without the scrolling, too little of it was left to be worth keeping.
- **On a Dossier's main image**: it is the same image as the Work hero, so most people had just seen it.
- **On the Work hero, once on arrival**: the strongest case, but it held back the main image for half a second on the page where people come to see the work.
- **On every large image**: the same costs everywhere, and a page full of it feels slow.
