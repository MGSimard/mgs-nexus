# Design system

## The look: Neo-Derelict

**Neo-Derelict** is the look of something built with total precision, then abandoned with the power still on. The surface holds: dark, spare and exact. Behind it is everything it was built to hide: bare machinery, drifting wreckage, signals nobody answers.

It stands for what a polished surface conceals, and for systems that keep running after the last person has left.

The site has two sides:

- **The surface** is every page people read or browse. It is intact and everything on it works: near-black, one red, mono type, square corners, 1px lines. Content fills the window from its top edge, and all navigation stays in the **Tower**, a column on the right.
- **The scenes** are the landing page, Stack and the 404 page, where you see what's behind it: a crashed pod under dead towers, a wreck behind a broken shell, a lost signal.

Judge new work by these:

- **The interface breaks, it doesn't rot.** Damage is structural: a torn sheet, a failing light, drifting debris. Never give a panel, control or background rust, grime, scratches or cracks, because it was abandoned, not worn out. Its only texture is the grain and scanlines `Layout` already adds. A picture can be weathered, as the landing page's is.
- **Damage never reaches what people came for.** Text, links and controls stay whole and legible, even in a scene.
- **Breakage stays in the scenes.** On a page people read, it would stop meaning anything.
- **Nothing is there to look technical.** No made-up codes, serials or readouts. The Map's sector codes are the one exception.

## Language

**Interface.** Neo-Derelict borrows the precision of aerospace technical manuals. Name the item, report the state or give the command. Keep the wording impersonal and as short as clarity allows.

**Write-ups.** MGSimard sets the voice and wording of all authored text, including project overviews, write-ups and Logs. When helping with a draft, follow MGSimard's direction and use the [existing project write-ups](src/content/work/) as a reference.

## Rules for every change

1. **Colours, fonts, easings, edges and focus rings come from the tokens in `src/css/global.css`.** The only raw colours allowed are the ones listed in `docs/design/colors.md`. A raw copy of a token stays behind when the token changes.
2. **The variants and components in these files are all that exist.** Never pass an unlisted variant. When nothing fits, style the element inside your own component from the tokens, and tell the user what was missing.
3. **CSS is written by hand, with no Tailwind, in the component's scoped `<style>`, inside `@layer components`.** `src/css/global.css` holds only tokens and element defaults, so deleting a component deletes its styles.
4. **Panels, cards and controls are flat and square.** Separate them with a 1px edge, a fill or a gap, never a shadow or a rounded corner. The exceptions are listed in `docs/design/layout.md`.
5. **Show a number only when it answers a question the reader has at that moment**: "14 of 57" while a filter is on, or a position in a sequence. Headers, navs, tabs, tiles and tags show their names alone.
6. **When existing code breaks a rule here, the rule wins.** Don't copy the code. Tell the user where it is.

## Form over function

The user can call "form over function" on something. Then how it looks or feels wins over the rule it breaks, accessibility included. Build it, tell the user in one line what it costs, and add it to this list. Only the user makes this call, and each one covers only what it names.

- **A Dossier's slideshow has no pause button.** It stops while someone uses it and starts again after 5 seconds, although WCAG 3.0 allows 5 seconds of motion in all.
- **The captures on a Dossier and in the image viewer show no Previous, Next, View full size or Zoom button.** The picture is pressed instead, and the mouse becomes the button's icon. The buttons are still there for a keyboard and a screen reader.
- **Stack's ship never stops drifting**, which is also longer than WCAG 3.0 allows.

## Topic files

Read the file for each kind of work your change includes, before you write the code.

| File                              | Read it when you                                                             |
| --------------------------------- | ---------------------------------------------------------------------------- |
| `docs/design/colors.md`           | set a text, background, border or overlay colour                             |
| `docs/design/typography.md`       | add visible text, or set a font, size, weight, case or tracking              |
| `docs/design/layout.md`           | add a page, or set spacing, a breakpoint, a radius, a `z-index` or scrolling |
| `docs/design/interaction.md`      | style hover, focus, press or a selection, add motion, or size a tap target   |
| `docs/design/components.md`       | need a button, link, tooltip, card, scroll area, carousel or image viewer    |
| `docs/design/tower.md`            | add navigation, page controls, search, tags, or a section                    |
| `docs/design/icons-and-images.md` | add or draw an icon, or show an image                                        |
| `docs/design/copy.md`             | write interface text, including section summaries and accessible names       |

`GLOSSARY.md` names the parts of the site, and `docs/intent/` says what each page is for.

## Keeping this current

A change to a token, a variant or a shared component updates its topic file in the same change. These files say what is true now. Why it changed goes in the commit message.
