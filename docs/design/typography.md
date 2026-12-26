# Typography

## Which font

```
What is the text?
├── The site's name → <Wordmark />, never text
├── The title of a page or card, when it names one thing: a project, a Log, a person, a reference → --font-serif
├── The main link, a tooltip, a Tower button, a Menu tile, an InfoCard title, a full-page message,
│   a heading in a Dossier's write-up, or a section title on a reference page → --font-heading
├── Paragraphs read from start to end: a write-up, or a Log with its headings → --font-prose
└── Everything else → set nothing, --font-mono is inherited
```

Mono is the default because most of the site is labels, lists and data. A name in a row, a quote or a line of details is data, so it stays mono, as a quoted author does on Bookmarks. Group labels inside a list stay mono too: Work's Platforms and Stack's sections.

| Token            | Typeface    | Weights                                             |
| ---------------- | ----------- | --------------------------------------------------- |
| `--font-mono`    | Geist Mono  | 400, and 600 or 700 for labels                      |
| `--font-heading` | Orbitron    | 700 or 800, and 600 for a reference page's sections |
| `--font-serif`   | Geist Serif | 400 only, the file has no other                     |
| `--font-prose`   | Geist       | 400, and 600 or 700 for headings                    |

**Geist is not loaded by default.** A page that uses `--font-prose` loads it in its head. Without this line the text silently falls back to the system font:

```astro
<PreloadedFont slot="head" cssVariable="--font-geist-sans" />
```

## The wordmark

`MGSIMARD` as a mark is `src/components/Wordmark.astro`, an SVG drawn from Maratype's outlines. It appears in the landing hero and the Menu's title, and nowhere else. Maratype isn't loaded as a font, and no other text imitates it: on every title it would stop reading as the site's mark.

```astro
<!-- Correct: a project's name is a serif title -->
<h1>{p.title}</h1>

<!-- Incorrect: a third place for the mark -->
<footer>
  <Wordmark />
</footer>
```

## Sizes

| Size        | Use                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------- |
| `0.75rem`   | dates on a Log                                                                               |
| `0.8125rem` | credits, filter status, Menu summaries, a Dossier's Discipline / Platform line and Abilities |
| `0.875rem`  | tags, handles, tooltips, bars in a Tower panel, code blocks                                  |
| `0.9375rem` | a write-up's body and headings, a tool's use on Stack                                        |
| `1rem`      | the default, and every text input                                                            |
| `1.0625rem` | a Log's body                                                                                 |
| `1.4rem`    | `ProgressLink`                                                                               |

- **Nothing a reader needs goes below `0.75rem`.** Smaller text exists only in key hints (`kbd`), the Map's sector codes and the landing page's current-role line.
- **Text inputs are never below `1rem`**, because iOS zooms the page when a smaller one is focused.

Titles scale with the window:

| Title             | Font    | Size                                                | Tracking   | Case       |
| ----------------- | ------- | --------------------------------------------------- | ---------- | ---------- |
| Dossier           | serif   | `clamp(2.5rem, 4.4vw, 4.5rem)`                      | `-0.03em`  | uppercase  |
| Project card      | serif   | `clamp(2.25rem, 3.4vw, 2.5rem)`                     | `-0.03em`  | uppercase  |
| Log               | serif   | `clamp(1.875rem, 1.4rem + 1.8vw, 3.25rem)`          | `-0.035em` | as written |
| Reference cover   | serif   | `clamp(1.25rem, 8.3cqi, 2.125rem)`                  | `-0.02em`  | as written |
| Bookmark author   | serif   | `1.75rem`                                           | `-0.02em`  | as written |
| Full-page message | heading | `clamp(2rem, 4vw, 4.5rem)`, up to `5rem` on the 404 | `-0.04em`  | uppercase  |

Titles use a line height of 1 to 1.1. A Dossier's title gets smaller than the table says when its longest word wouldn't fit on one line, so a word never splits.

## Case

Uppercase comes from `text-transform` in CSS. The markup keeps normal case (`Open dossier`), so screen readers and copied text get words, not capitals.

- **Uppercase**: project titles, Abilities, Platform labels, the Discipline / Platform line, dates and `##` headings on a Log, and everything in `--font-heading` except a reference page's section titles.
- **As written**: sentences, people, references, Log titles, saved links, tools, tags, text buttons.

## Tracking

- Uppercase mono labels: `0.04em` to `0.08em`.
- Serif titles and large Orbitron titles: negative, as in the table above.
- `--font-heading` at `1.6rem` or smaller: none, except the vertical Tower button and write-up headings (`0.06em` to `0.08em`).
- Sentences: none.

## Reading text

| Text             | Width       | Line height | Colour               |
| ---------------- | ----------- | ----------- | -------------------- |
| Dossier write-up | `68ch` max  | 1.65        | `--foreground-muted` |
| Dossier overview | `60ch` max  | 1.55        | `--foreground-muted` |
| Log              | `42rem` max | 1.7         | `--foreground`       |

- Links inside reading text are underlined with `text-underline-offset: 0.2em`. Links elsewhere aren't underlined at rest.
- `text-wrap` is already set: `pretty` on the page and `balance` on headings.
- A number that changes in place, or a date, gets `font-variant-numeric: tabular-nums`.

## New characters

Each font file holds ASCII and the few other characters the site already uses. When you add a new accented letter or symbol to text set in Geist, Geist Serif or Orbitron, add it to `CORE` in `scripts/subset-fonts.py` and tell the user to run the script, or it loads a second file and loses its kerning. `tabular-nums` works on Geist and does nothing on Geist Serif or Orbitron, whose files have no tabular digits. Every digit in Geist Mono is already the same width.
