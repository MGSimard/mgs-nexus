# Fonts ship as a core and an extended file

Each web font is cut into two files. The core holds ASCII, common punctuation and the other characters the site uses today, and it is preloaded. The extended file holds every other character the uncut font rendered here, and `unicode-range` downloads it only when a page needs one. `PreloadedFont.astro` preloads the core alone, because `preload` on Astro's `Font` would load both.

`scripts/subset-fonts.py` writes the files and `src/assets/fonts/unicode-ranges.json`. It needs Python with `fonttools` and `brotli`. Run it after updating Geist or changing which characters or features the site uses.

## Consequences

- Kerning does not cross files. An accented letter from the extended file sits slightly differently beside core letters, so move a character into `CORE` once the site uses it in Geist, Geist Serif or Orbitron.
- Digits are in the core and the fraction slash is not, so `1⁄2` stays three characters. Use `½`.
- `tnum` stays although no rule asks for it on Geist: browsers number lists with tabular figures.
- Geist and Geist Mono start at weight 400. The top stays at 900 because `<strong>` in a bold heading reaches it.
- The `font-face` weight ranges still say `100 900`, because Astro derives the fallback fonts from them.
- Social images read the uncut Geist Serif and the Geist packages, so keep both.
