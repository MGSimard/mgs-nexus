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

- **Size a solid icon with `font-size` on its parent**, never with `width` and `height`. Use `1.25rem` in `Button`, `TowerActions` and `ProfileLinks`, `1.5rem` in `TowerAnchors`, `2rem` for the section's pages. In a row, a panel bar or a credit link the icon takes the size of the text, so set nothing.
- Icons are `aria-hidden`. The button or link around them carries the name.
- Add a new control icon to `src/lib/ui-icons.ts` before you use it. An Ability needs its icon in `src/lib/ability-icons.ts` before any project can list it.

## Images

- Show an image with `Image` from `astro:assets`, with `widths` and `sizes`. `src/lib/image-widths.ts` gives the widths for a large image, and `src/lib/planet.ts` the landing page's planet.
- **`sizes` is the width the image really gets**, after the Tower, the gaps and the columns: `calc(50vw - 3.875rem)` for a cover on a phone, not `50vw`. The browser takes the next width up, so a guess that's a little too wide often sends a file twice as heavy.
- The biggest image on the first screen gets `fetchpriority="high"`, and no other image on the page does. The landing page has two: the background behind the Map, then the planet. On Bookmarks the first two posts get it, because every image there starts loading at once.
- **An image on a dark surface gets a hairline**, so a dark picture doesn't melt into the page:

```css
outline: 1px solid rgb(255 255 255 / 0.1);
outline-offset: -1px;
```

- On covers and reference pages, images get no hairline, crop, tint or text over them, because they are other people's work. They use `object-fit: contain`.
- A capture on a Dossier rests whole, and the space around it is filled with a blurred copy of itself. It keeps that place in the frame while a reader walks into it, and only what it shows comes closer.
- Crop with `object-fit: cover` only for the Work hero, a thumbnail, a bookmark's image or a Log's hero.
- Images appear as soon as they load, with no fade or reveal.
- **Until a big picture is there, a blocky copy of it stands in**, so a visitor sees something of it from the first paint: the Work hero, the first capture of a Dossier, the covers and images in References, and the images of a saved post. `src/lib/tiny.ts` makes it and writes it into the page, at about 100 bytes. It is `24` pixels wide for a picture that leads its page and `12` for one of many, which keeps the blocks about the same size and the page light. It ends `2px` inside the picture, or its edge shows along the picture's. For a picture shown whole in a box of another shape, put `BlockyCopy` right before it:

```astro
<BlockyCopy src={src} width={12} />
<Image src={src} alt={alt} widths={widths} sizes={sizes} />
```

- The first image in view is `loading="eager"`. The rest are `lazy`.
- `alt` describes the image where it is content (`Sonata V2 capture 3`). It is empty where the text beside it already names the subject.

## The red print

A picture on a red ground is printed in black on `--accent`: `grayscale(1)` with raised contrast and brightness, and `mix-blend-mode: multiply` over an `--accent` ground. It is used on the selected shell and the landing page's planet. Use it to mark a selection or in a scene, never as a hover effect or a general photo style.

The Menu's pictures are grey and dimmed, `grayscale(1) brightness(0.7)`, so the red bar of the current section stays the loudest thing there. Hover and press bring the colour back.

## Depth maps

On a Dossier, scrolling over the captures walks into them, and things nearby pass the reader faster than things far away. The page works out what is near and what is far from a depth map: a small grey picture in the project's `depth/` folder, named like its capture. `pnpm depth <work id> [first-last]` makes them, and prints how to install the model the first time. Run it for one project at a time, because every run loads its own model and several at once stall the computer.

Every capture has one, unless it's the only capture of its project, because then there is nothing to walk to. How it's made depends on what is in it:

```
What does the capture show?
├── A place, or one thing in front of an empty ground → The model measures it. Nothing to mark
└── A website, an app, a script, a texture → Look at it and mark its layers in depth/layers.json
```

The model bends text and windows, so there it only gets to look at pictures inside the layers. `layers.json` lists the layers of each capture by file name, from back to front. A `box` is `[left, top, right, bottom]` on the capture drawn `960` wide, and `near` goes from `0`, the ground, to `1`:

```json
"vertexblog_1": [
  { "box": [0, 517, 960, 540], "near": 0.3, "as": "panel" },
  { "box": [385, 59, 871, 243], "near": 0.45, "as": "panel" },
  { "box": [223, 202, 572, 437], "near": 0.85, "as": "panel" },
  { "box": [234, 272, 526, 322], "near": 0.92, "as": "ink" }
]
```

- `as` says what is in the box: `panel`, `scene` (a panel with a picture in it), `ink` (icons or letters on any ground), `nodes` (a visual script) or, left out, text. `Layer` in `scripts/depth-layers.ts` explains each one and the other fields.
- **Give depth to what the design puts first.** A popup is nearest, then the current item or the title, then the cards. What is switched off stays on the ground.
- Set what is above a line of text at most `0.2` nearer than the text. The nearer one grows over it and covers it.
- Lean a long list, a table or a document with two numbers, `"near": [0.1, 1]`, instead of lifting its rows one by one.
- A box may be `5` off, because it snaps to the edge it finds there. Around text, leave a little room on each side, or a letter tears off.
- Sonata V2's maps are put together by hand from the model's and have no layers, so running `pnpm depth` on it would replace them with worse ones.

## Menu pictures

The Menu's tiles show the pages they open, saved in `src/assets/menu/`. After you change how one of those pages looks, run `pnpm menu-pictures` with the dev server on. Without it the Menu shows the old page.

## Files

Images are committed as WebP, because a PNG or JPEG original would stay in the git history for good. Put originals in `_inbox/`, which git ignores, and `pnpm images` writes the converted files to `_inbox/out/`. `pnpm capture` saves screenshots of a site straight into a Work project. A Work thumbnail is a composed square emblem, not a crop of a capture. A video is kept as a still.

## Social images

Work and Logs pages get a card drawn from their first capture or hero by `src/lib/dossier.ts`. A page without one keeps the shared artwork. They're JPEGs under 300 KB, because WhatsApp leaves out an image that's too heavy, and the grain makes a PNG four times that. A project's thumbnail is a logo, so it never stands in for a capture.
