---
name: animus-ui-typography
description: Choose and fix fonts, sizes, spacing and line breaks. Use when picking or adding a font, building a type scale, or when text is hard to read, wraps badly or gets cut off.
---

# UI typography

`DESIGN.md` says which fonts and sizes exist, so use those. Come here to choose new ones, or when text looks wrong.

## Choosing

- **Two typefaces do almost everything.** Pair them for contrast, because two that look alike look like a mistake.
- **Sizes come from a short scale**, and every extra one weakens the rest.
- **Line height has no unit.** It's near 1.1 on big titles and 1.5 or more on paragraphs.
- **Letters sit closer in big titles and further apart in small capitals.** Sentences are left alone.
- **Lines run 45 to 75 characters.**

## Loading

- Load `woff2`, in the weights the page uses and with the characters it needs. A letter that's missing from the file shows up in another font.
- `font-synthesis: none` makes a missing weight easy to spot. Otherwise the browser fakes one.
- Match the fallback font's size to the real one, or the page jumps when the font arrives.
- Use the named property, such as `font-variant-numeric`. `font-feature-settings` switches off every feature it doesn't mention.

## Breaking and cutting

- Headings get `text-wrap: balance` and short text gets `pretty`.
- An ellipsis that never appears, or text that pushes its neighbour out, usually needs `min-width: 0` on its flex or grid item.
- An address or a long word needs `overflow-wrap: anywhere`. A badge or a button's label needs `white-space: nowrap`.
- Text that's cut off can be read in full somewhere.
- Tall accents get clipped when a tight line height meets `overflow: hidden`.

## Characters

Write real ones: curly quotes, `…`, and an en dash in ranges. Write capitals with `text-transform`, so copied and spoken text stays normal.
