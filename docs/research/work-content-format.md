# Work dossier content format (Astro 7)

Researched 2026-12-04 against the installed astro 7.4.13 (`node_modules/astro/package.json`), its source under `node_modules/astro/dist`, docs.astro.build and developers.cloudflare.com. Paths under node_modules are given relative to the installed package, e.g. `dist/content/loaders/glob.js` means node_modules/astro/dist/content/loaders/glob.js. The installed package ships no CHANGELOG.md, so release history comes from the upgrade guides.

Paths that don't exist yet (src/content.config.ts, src/content/work/…) are written without code formatting so `pnpm lint:docs` doesn't flag them.

## Recommendation

Make one content collection, `work`. Each Work dossier is a folder at src/content/work/&lt;id&gt;/ holding an index.md, its square thumbnail and its gallery WebPs. Load the folders with `glob({ pattern: "*/index.md" })`. Put the structured fields in YAML frontmatter, validated by a `z.strictObject` schema in which every field is required. Declare the thumbnail as `image()` and the gallery as `z.array(image())`, both with paths relative to the folder (`./01.webp`). The write-up is the Markdown body, rendered with `render()` / `<Content />`.

Make a second small collection, `platforms`, loaded with `file()` from one YAML file. It holds each Platform's name, Discipline, position and "more" link. Each dossier points at its Platform with `reference("platforms")` and sets an integer `order` within that Platform. The Discipline is stored only on the Platform, so a dossier can't disagree with the Platform it belongs to.

Why this pattern:

- It is the only option that keeps one file per dossier, gives prose real Markdown editing and type-checks every field and image path at build.
- The folder name becomes the URL id, so renaming a title never moves a URL.
- It needs nothing beyond what Astro installs by default.

Don't use MDX, Markdoc, YAML/JSON data files or a TS module (see 1).

## 1. Format options

| Option                             | Type safety                                                                                                                        | Prose editing                                                 | Consistency                                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `glob()` + `.md` + frontmatter     | Zod schema on frontmatter, `image()` checks paths ([content collections](https://docs.astro.build/en/guides/content-collections/)) | Native Markdown body                                          | One file per entry                                                                       |
| `.mdx`                             | Same schema                                                                                                                        | Markdown plus JSX/components, which a write-up doesn't need   | Same, but needs the `@astrojs/mdx` integration and opens the door to components in prose |
| YAML/JSON via `glob()` or `file()` | Same schema                                                                                                                        | Prose is a YAML/JSON string: the same `\n\n` problem as today | A YAML file plus a separate .md would mean two files per entry                           |
| Typed TS module                    | `satisfies`, with images through `import`                                                                                          | Prose stays in strings                                        | Not a content collection: no `render()`, no digest, no `image()`                         |

- The glob loader reads "Markdown, MDX, Markdoc, JSON, YAML, or TOML" ([content loader reference](https://docs.astro.build/en/reference/content-loader-reference/)).
- The `file()` loader reads one file holding "an array of objects with a unique `id` field, or an object with IDs as keys" (same page; `dist/content/loaders/file.d.ts`).
- A frontmatter string such as `overview` stays plain data. Only the body goes through the Markdown processor (`dist/vite-plugin-markdown/content-entry-type.js` parses the frontmatter and renders the body). So a one-line overview can stay plain text.

## 2. Images: `image()`

- Use `schema: ({ image }) => …`. "The image is imported and transformed into metadata", so the field can be passed straight to `<Image />` or `getImage()`, and paths are relative to the entry's folder ([Images guide, images in content collections](https://docs.astro.build/en/guides/images/)). `SchemaContext` exposes `image` ([astro:content reference](https://docs.astro.build/en/reference/modules/astro-content/)).
- During sync, `image()` turns the string into a prefixed import marker. A bare `cover.webp` is normalised to `./cover.webp` when the file exists next to the entry (`dist/content/utils.js` around line 88).
- Image fields are collected wherever they sit in the data, including inside arrays (`dist/content/mutable-data-store.js` around line 360 walks all values). So `z.array(image())` works. The docs show only single-image examples.
- **Wrong path:**
  - In the content-layer path, the image import resolves through Vite. A miss throws `ImageNotFound`: "Could not find requested image `<path>`. Does it exist?" (`dist/content/vite-plugin-content-assets.js` line 33; message in @astrojs/runtime `errors-data.js` line 715).
  - The legacy/direct path reports "Image X does not exist. Is the path correct?" (`dist/content/runtime-assets.js`).
  - Either way the build fails.
- `image().refine()` is not supported ([content collections](https://docs.astro.build/en/guides/content-collections/)). So the schema can't enforce square thumbnails or 16:9 captures. A check would have to read `width`/`height` in code, for example in src/lib/work.ts.
- **Images in the write-up body:**
  - Relative images in a Markdown body are collected and optimised (`rendered.metadata.imagePaths` feeds `assetImports` in `dist/content/loaders/glob.js`).
  - To forbid them, see 5.

## 3. Entry ids and stable URLs

- **Default glob id** (`dist/content/loaders/glob.js`, `generateIdDefault`):
  1. A `slug` frontmatter field wins: `if (data.slug) return String(data.slug)`.
  2. Otherwise the path relative to `base` loses its extension.
  3. Each segment is passed through github-slugger.
  4. A trailing `/index` is stripped (`dist/content/utils.js` line 214).
  - So `junk-flea/index.md` gets the id `junk-flea`. The docs confirm the github-slugger default and `generateId({ entry, base, data })` ([content loader reference](https://docs.astro.build/en/reference/content-loader-reference/)).
- Since v6 the entry `id` is the slug. `entry.slug` and `entry.render()` are gone ([v6 upgrade guide](https://docs.astro.build/en/guides/upgrade-to/v6/)).
- Two entries with the same id log `DuplicateContentEntrySlugError`. It throws only when `prerenderConflictBehavior` is `"error"` (`dist/content/loaders/glob.js`).
- **Advice:** let the folder name be the id. Don't add `slug` (a second source of truth) or a custom `generateId`. The folder names must match today's `slug(title)` ids, such as `junk-flea` and `station-58`, so existing URLs keep working. The title is then free to change.

## 4. Ordering and Platforms

- "The sort order of generated collections is non-deterministic and platform-dependent", so you "must sort the collection entries yourself" ([content collections](https://docs.astro.build/en/guides/content-collections/)). This applies to `file()` collections too, so Platforms need an explicit `order` as well.
- **Options:**
  - **An `order` integer in each entry.** The entry stays self-contained, and the schema validates it. Moving an entry can mean renumbering, so use sparse steps (10, 20, 30…). Duplicates aren't caught by the schema, so check for them in src/lib/work.ts.
  - **A filename prefix** (`03-junk-flea/`). The prefix leaks into the id unless `generateId` strips it, and reordering renames folders and churns git history. Not recommended.
  - **A list of ids on each Platform** (`projects: [reference("work")]`). Reordering happens in one place, but adding a dossier means touching two files, and `reference()` doesn't check that the target exists (below).
- **`reference()`:**
  - It only shapes the value into `{ id, collection }` at parse time (`createReference` in `dist/content/runtime.js` line 475).
  - The docs say: "Validation of referenced entries happens at runtime when using `getEntry()` or `getEntries()`". `getEntry()` returns `undefined` for a missing entry ([astro:content reference](https://docs.astro.build/en/reference/modules/astro-content/)).
  - So make src/lib/work.ts throw when `getEntry(p.data.platform)` is undefined. Then a mistyped Platform id fails the build.
- **Platform data:** the YAML holds `name`, `discipline`, `order` and `more` per Platform. The values come from the current `section`/`more` keys in src/lib/work-projects.json.

## 5. Rendering the body and restricting Markdown

- `render(entry)` returns `{ Content, headings, remarkPluginFrontmatter }` ([astro:content reference](https://docs.astro.build/en/reference/modules/astro-content/)). Since v6 it is imported from `astro:content`, not called as `entry.render()` ([v6 upgrade guide](https://docs.astro.build/en/guides/upgrade-to/v6/)).
- **The Markdown processor in Astro 7:**
  - Sätteri, a Rust compiler, is the default ([Markdown guide](https://docs.astro.build/en/guides/markdown-content/); [v7 upgrade guide](https://docs.astro.build/en/guides/upgrade-to/v7/)).
  - `markdown.remarkPlugins` and `markdown.rehypePlugins` are deprecated and need `@astrojs/markdown-remark` (`dist/types/public/config.d.ts`, `markdown.processor` and `markdown.remarkPlugins`).
  - The processor is configured per project, optionally split between Markdown and MDX. There is no per-collection processor ([Markdown guide](https://docs.astro.build/en/guides/markdown-content/)).
- **Scoping a subset to Work anyway (verified from source, not documented):**
  - A Sätteri plugin entry can be a factory `(ctx) => plugin | null`. `ctx.fileURL` is the file being compiled, and returning null leaves the plugin out for that file (installed satteri 0.11.7, `dist/plugin.d.ts`, `PluginFactoryContext`).
  - Astro passes `fileURL` for collection entries (`dist/vite-plugin-markdown/content-entry-type.js` line 29).
  - Mdast plugins have per-node visitors such as `image`, `html`, `code`, `table`, `list`, `blockquote` and `heading` (satteri `dist/mdast/mdast-visitor.d.ts`).
  - So a `satteri({ mdastPlugins: [factory] })` in astro.config could throw on those nodes, but only for files under src/content/work/. A future blog would not be affected.
  - That a thrown error inside a visitor fails the build with a clear message is not verified.
- **Simpler fallback:** a repo script in the style of `scripts/lint-doc-paths.ts` that rejects `![`, `<`, fences, tables and lists in src/content/work/\*/index.md.
- `features.gfm: false` turns off tables, footnotes, strikethrough and task lists for the whole site (satteri `dist/compile-types.d.ts`). Images and raw HTML have no feature switch.
- Raw HTML in Markdown is kept as opaque raw nodes by default (satteri `dist/compile-types.d.ts`, `rawHtml`).
- **What the current write-ups need:** Junk Flea uses `#### Gameplay` headings, and other entries use `_emphasis_` and `[links](…)`. The subset should therefore allow paragraphs, links, emphasis and one heading level, and reject images, HTML, code, tables, lists and blockquotes.

## 6. Build cost, caches, Cloudflare limits

- **Image generation:**
  - Images are generated after pages, with a queue whose concurrency is `os.availableParallelism()` (`dist/core/build/generate.js` lines 224–229).
  - Each result is cached in `<cacheDir>/assets/` and reused on a hit (`dist/assets/build/generate.js` line 17 and lines 93–117).
  - `cacheDir` defaults to `./node_modules/.astro` (`dist/types/public/config.d.ts`, `cacheDir`).
  - The docs agree that responsive images "may increase the build time of your project, especially if you have a large number of images", and that keeping the cache directory lets assets be reused ([Images guide](https://docs.astro.build/en/guides/images/)).
  - No primary source gives a time per image for sharp. Measure it.
- **Skipping sharp entirely:**
  - An `image()` import emits the original file into `_astro/` with a hash. Only `<Image>`, `<Picture>` and `getImage()` queue sharp transforms (`dist/content/runtime-assets.js` emits on import; transforms are collected per use in `dist/core/build/generate.js`).
  - The captures are already WebP. Rendering them as `<img src={img.src} width={img.width} height={img.height}>` (sizes coming from the metadata) costs no sharp time.
  - Keep `<Image>` for the hand-made thumbnail, or use it for gallery images only where a resize is actually wanted.
- **Cloudflare Workers Builds cache:**
  - Astro's `node_modules/.astro` and the pnpm store are cached automatically once you enable it (Settings > Build > Build cache).
  - The cache is purged 7 days after its last read, and each project gets 10 GB.
  - Custom cache paths are not supported, so keep the default `cacheDir` ([Workers build caching](https://developers.cloudflare.com/workers/ci-cd/builds/build-caching/)).
  - That one directory holds the image cache, the build data store (`dist/content/paths.js` line 8) and the incremental manifest (`dist/core/build/incremental.js` line 7), so all three persist together.
  - The repo has no deploy setup yet (README.md task "Deploy to Cloudflare Workers").
- **Workers static assets limits:** 20,000 files per Worker version on Free and 100,000 on Paid (Wrangler ≥ 4.34.0), and 25 MiB per file ([Workers limits](https://developers.cloudflare.com/workers/platform/limits/)). About 340 originals plus any transforms is far below either. Workers Builds timeout and memory limits weren't on that page and weren't checked.

## 7. `experimental.incrementalBuild`

- **What it does:**
  - Added in 7.2 (`dist/types/public/config.d.ts`).
  - A page is skipped only when `getStaticPaths()` returned a `cacheKey`, the route's dependency hash matches, and the content entries it rendered still have the same render hash (`dist/core/build/incremental.js`, `canSkip`, lines 70–97).
  - The docs suggest `cacheKey: String(entry.digest)` for collection entries ([incremental build](https://docs.astro.build/en/reference/experimental-flags/incremental-build/)).
- **When it rebuilds everything:** a config or dependency change invalidates everything, `build.concurrency > 1` turns the cache off, `astro build --force` re-renders all, and middleware changes are not tracked (same page).
- **Caveat:**
  - The glob digest hashes only the .md file's text: `generateDigest(contents)` in `dist/content/loaders/glob.js`.
  - Replacing a gallery WebP in place under the same name leaves the digest unchanged. Whether the dependency hash or the recorded static images catch that is not verified.
  - Run `astro build --force` after swapping image bytes, or add new images under new names.
- How `experimental.parallelPrerender` (7.4) interacts with the incremental cache is not documented.

## 8. Astro 6/7 content-layer changes that matter here

- **v6** ([upgrade guide](https://docs.astro.build/en/guides/upgrade-to/v6/)):
  - Legacy collections are removed. The config must live at src/content.config.ts (src/content/config.ts throws `LegacyContentConfigError`), every collection needs a `loader`, and `type: 'content' | 'data'` is gone.
  - Zod 4: import `z` from `astro/zod`, since `z` from `astro:content` is deprecated. Defaults must match the output type, and custom messages use `error:`.
  - Live collections are stable. They run at request time and cannot optimise images ([content collections](https://docs.astro.build/en/guides/content-collections/)), so they don't fit here.
- `astro/zod` re-exports `zod/v4` (`dist/zod.d.ts`), and the installed version is zod 4.6.7.
- **v7:**
  - Sätteri replaces remark/rehype as the default Markdown processor ([v7 upgrade guide](https://docs.astro.build/en/guides/upgrade-to/v7/)).
  - The glob option `deferRender` (7.1) defers Markdown rendering to cut memory. It's not needed for 52 short entries.
  - `experimental.collectionStorage: 'chunked'` (7.1) splits the data store (`dist/types/public/config.d.ts`). Also not needed at this size.
- `experimental.contentIntellisense` gives frontmatter autocompletion in VS Code from the schema (`dist/types/public/config.d.ts`). It's an optional DX gain.

## Recommended pattern

Layout:

```
src/content.config.ts
src/content/platforms.yaml
src/content/work/junk-flea/index.md
src/content/work/junk-flea/thumbnail.webp
src/content/work/junk-flea/junk-flea_1.webp
src/content/work/junk-flea/junk-flea_2.webp
src/content/work/junk-flea/junk-flea_script6.webp
```

src/content.config.ts:

```ts
import { defineCollection, reference } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

const platforms = defineCollection({
  loader: file("src/content/platforms.yaml"),
  schema: z.strictObject({
    name: z.string(),
    discipline: z.enum(["web", "game"]),
    order: z.number().int(),
    more: z.url().nullable(),
  }),
});

const work = defineCollection({
  loader: glob({ pattern: "*/index.md", base: "./src/content/work" }),
  schema: ({ image }) =>
    z.strictObject({
      title: z.string(),
      platform: reference("platforms"),
      order: z.number().int(),
      role: z.string(),
      stack: z.array(z.string()).min(1),
      features: z.array(z.string()),
      overview: z.string(),
      live: z.url().nullable(),
      source: z.url().nullable(),
      wip: z.boolean(),
      thumbnail: image(),
      gallery: z.array(image()),
    }),
});

export const collections = { platforms, work };
```

Every field is required, with no `.optional()` or `.default()`. So every index.md has the same keys, and an absent link is written as `null`. `strictObject` rejects stray keys such as an old `githubRepo`.

src/content/platforms.yaml (excerpt):

```yaml
- id: halo-infinite
  name: Halo Infinite
  discipline: game
  order: 20
  more: null
- id: frontend-mentor
  name: Frontend Mentor
  discipline: web
  order: 30
  more: https://www.frontendmentor.io/profile/MGSimard/
```

src/content/work/junk-flea/index.md (real data from src/lib/work-projects.json, with the heading level normalised to `###`):

```md
---
title: Junk Flea
platform: halo-infinite
order: 20
role: Level Design
stack: [Halo Infinite Forge]
features: [Level Design, Environmental Art, Scripting]
overview: Similarly to the previous project, "Overdose", Junk Flea was also a recreation of a map originating from Combat Arms.
live: null
source: null
wip: false
thumbnail: ./thumbnail.webp
gallery:
  - ./junk-flea_1.webp
  - ./junk-flea_2.webp
  - ./junk-flea_3.webp
  - ./junk-flea_4.webp
  - ./junk-flea_5.webp
  - ./junk-flea_6.webp
  - ./junk-flea_7.webp
  - ./junk-flea_8.webp
  - ./junk-flea_9.webp
  - ./junk-flea_10.webp
  - ./junk-flea_11.webp
  - ./junk-flea_12.webp
  - ./junk-flea_13.webp
  - ./junk-flea_14.webp
  - ./junk-flea_15.webp
  - ./junk-flea_16.webp
  - ./junk-flea_17.webp
  - ./junk-flea_18.webp
  - ./junk-flea_19.webp
  - ./junk-flea_20.webp
  - ./junk-flea_script1.webp
  - ./junk-flea_script2.webp
  - ./junk-flea_script3.webp
  - ./junk-flea_script4.webp
  - ./junk-flea_script5.webp
  - ./junk-flea_script6.webp
---

This was also developed within Halo Infinite's Forge tool over the course of over 400 hours shortly after the tool's release. The process for this level was slightly different, rather than "eyeballing" it off of Youtube videos, I resorted to seeking out shady tools to rip the original map files out of Combat Arms. Once the original map files were acquired, I brought them into Blender to use as reference for measurements and positioning. Once again however, the level was entirely created with primitive shapes and stock Halo Infinite assets. The majority of props are actually primitive groups.

In this release I also introduced Gun Game to Halo Infinite - a script set which keeps track of a player's scoring on kill to change their weapon according to the corresponding index within a weapon list. The scripting is included within the last section of this article.

### Gameplay

Junk Flea's primary game modes are standard types of Free for All & Team Deathmatch. Each team spawns within their own buildings at the beginning, and then eventually follows a dynamic spawn system across the map depending on threat proximity during the match. A night version was planned specifically for Quarantine (Infection) however due to a lack of specific nodes within Forge's script system, I had decided to put the night version on hold.

With the introduction of my Gun Game game mode/scripts alongside the map, an alternative version supporting it was also released. It follows the standard Gun Game ruleset; You gain a level upon killing opponents with your intended weapon and lose a level through being melee'd or self-inflicted death. Ammo can be replenished by killing an opponent with melee. The script system allows anyone to modify their own version in Forge simply by modifying the weapon list. Since the script is fully data-driven, score and all other settings automatically adjust to fit. Once a player cycles through all available weapons, they win the round.

### Scripting

Not specific to Junk Flea, but since it was developed alongside it I decided to include the Gun Game script written for its first implementation. This prefab can be imported into any map to turn them into a Gun Game FFA compatible map made specifically for its custom game mode I created. Weapon lists, level up, kill confirmation, scoring etc all handled by the script prefab.
```

Consumers:

- src/lib/work.ts becomes an async module over `getCollection("work")` and `getCollection("platforms")`. It resolves each Platform (throwing on a miss), derives the Discipline from it, sorts by Platform `order` then entry `order`, and keeps exporting `web`, `game`, `featured` and the Platform groups for `src/components/ShellSelect.astro`.
- `src/pages/work/[id].astro` maps entries to `params: { id: entry.id }` with `cacheKey: String(entry.digest)` and renders `<Content />` from `render(entry)`. That replaces src/lib/write-up.ts, which can then be deleted along with src/lib/work-projects.json.

## Unverified

- No first-party numbers on sharp's cost per image. Measure a cold build.
- Whether incremental builds notice a gallery WebP replaced in place under the same name (7).
- Whether an error thrown in a Sätteri visitor gives a clean, located build error (5).
- How `experimental.parallelPrerender` interacts with the incremental cache.
- Workers Builds limits on build time and memory.
- That `z.array(image())` works is read from the source (`dist/content/mutable-data-store.js`), not from docs. Confirm it on the first build.
