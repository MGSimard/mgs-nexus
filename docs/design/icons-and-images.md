# Icons and images

## Which icon style

```
Is the icon inside something you can press?
├── Yes → solid, from uiIcon() in src/lib/ui-icons.ts
└── No
    ├── It names an Ability → abilityIcon() in src/lib/ability-icons.ts
    └── It decorates or labels something else → hairline, drawn in the component
```

Solid reads as something to press, and hairline recedes behind the controls. An icon needed in both roles is drawn twice.

```astro
<!-- Correct -->
<Fragment set:html={uiIcon("external")} />

<!-- Incorrect: a character for an icon, and an icon library -->
<span>↗</span>
<ExternalLinkIcon size={16} />
```

Never use emoji, Unicode symbols or an icon package. `×` and `/` between words are separators, not icons (`docs/design/copy.md`).

## Drawing one

|       | Solid                                     | Hairline                                               |
| ----- | ----------------------------------------- | ------------------------------------------------------ |
| Grid  | 16 units                                  | 32 units, drawn inside the 3 to 29 box                 |
| Paint | `fill="currentColor"`, `evenodd` cut-outs | `stroke="currentColor"`, width 2, square caps, no fill |
| Size  | `1em`                                     | `32px` for an Ability, set in CSS for anything else    |

- **Size a solid icon with `font-size` on its parent**, never with `width` and `height`. In use: `1.25rem` in `Button` and `TowerActions`, `1.5rem` in `TowerAnchors`, `2rem` for the section's pages. In a row, a panel bar or a credit link the icon takes the size of the text, so set nothing.
- Icons are `aria-hidden`. The button or link around them carries the name.
- Add a new control icon to `src/lib/ui-icons.ts` before you use it. An Ability needs its icon in `src/lib/ability-icons.ts` before any project can list it.

## Images

- Show an image with `Image` from `astro:assets`, with `widths` and `sizes`. `src/lib/image-widths.ts` gives the widths for a large image.
- **An image on a dark surface gets a hairline**, so a dark picture doesn't melt into the page:

```css
outline: 1px solid rgb(255 255 255 / 0.1);
outline-offset: -1px;
```

- On covers and reference pages, images get no hairline, crop, tint or text over them, because they are other people's work. They use `object-fit: contain`.
- A capture on a Dossier is never cropped either. The space around it is filled with a blurred copy of itself.
- Crop with `object-fit: cover` only for the Work hero, a thumbnail, a bookmark's image or a Log's hero.
- Images appear as soon as they load, with no fade or reveal.
- The first image in view is `loading="eager"`. The rest are `lazy`.
- `alt` describes the image where it is content (`Sonata V2 capture 3`). It is empty where the text beside it already names the subject.

## The red print

A picture on a red ground is printed in black on `--accent`: `grayscale(1)` with raised contrast and brightness, and `mix-blend-mode: multiply` over an `--accent` ground. It is used on the selected shell and the landing page's planet. Use it to mark a selection or in a scene, never as a hover effect or a general photo style.

## Files

Images are committed as WebP, because a PNG or JPEG original would stay in the git history for good. Put originals in `_inbox/`, which git ignores, and `pnpm images` writes the converted files to `_inbox/out/`. `pnpm capture` saves screenshots of a site straight into a Work project. A Work thumbnail is a composed square emblem, not a crop of a capture. A video is kept as a still.

## Social images

Work and Logs pages get a card drawn from their first capture or hero by `src/lib/dossier.ts`. A page without one keeps the shared artwork. A project's thumbnail is a logo, so it never stands in for a capture.
