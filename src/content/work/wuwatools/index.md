---
title: WuwaTools
overview: Toolset for Wuthering Waves, containing a character roster, tier list creator & an interactive world map.
abilities: [Character Roster, Tier List Creator, Interactive World Map]
badges: []
link: https://wuwatools.web.app/
source: https://github.com/MGSimard/WuwaTools/
thumbnail: ./thumbnail.webp
gallery: []
---

This project was an excuse to learn the basics of TypeScript, naturally I end up spending more time wrangling with unrelated stuff like Drag & Drop. Bounced from library to library, settled for the alpha rewrite of dnd-kit by Clauderic. Following his documentation, refactor took about 10 minutes tops, pretty baller library rewrite.

The major problem writing this application was that there was no public API for Wuthering Waves, so I had to write the entire JSON data myself (without keys it's about 70k characters by now). Bit of a nightmare, without mentioning maintaining all of it between updates.
