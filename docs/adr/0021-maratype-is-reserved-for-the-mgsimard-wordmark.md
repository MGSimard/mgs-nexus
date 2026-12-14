# Maratype is reserved for the MGSIMARD wordmark

The landing hero and the Menu share `Wordmark.astro`. It draws MGSIMARD from the original Maratype outlines in an inline SVG and provides the name as visually hidden text. The hero uses the original glyph advances. The Menu adds 0.06em of tracking. Both inherit the surrounding text color.

These are the only two uses of Maratype, so the site can display its mark without loading a font. Keep the original font and license in `src/assets/fonts/maratype/` in case the outlines need to be regenerated.

## Consequences

- Use `--font-serif` for a named thing (a project, a contract) and `--font-heading` for a section or a label.
