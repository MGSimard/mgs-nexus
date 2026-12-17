# Work projects are a content collection ordered by a Platforms file

Each Work project is a folder under `src/content/work/<id>/` holding an `index.md`, its thumbnail and its gallery, loaded as the `work` content collection with the glob loader. The folder name is the project's id and its URL, `/work/<id>`, so renaming a title never moves a page. The frontmatter is flat YAML checked by a strict schema: every key is required, `null` means none, and an unknown key fails the build. The Markdown body is the write-up, rendered by Astro, which replaces the JSON dump from the old site and its write-ups held as strings split on blank lines. Research behind the choice: `docs/research/work-content-format.md`.

Order and grouping live in one file, `src/content/work/platforms.json`. It is keyed by Discipline (`web`, `game`), each holding its Platforms in order, and each Platform lists its project ids in order. Position is the order: there are no order numbers, so moving or deleting a project leaves no holes. A project's frontmatter names neither its Platform nor its Discipline; `platforms.json` is their only home. When the site builds, every id in `platforms.json` must have a folder, every folder must be listed, and no id may appear twice within one Discipline, or the build stops and names the fix. A project that belongs to both Disciplines, such as Sonata V2, is listed once under each; its Dossier still has one home, its web listing, which sets its back link and its launch label.

The write-up is a Markdown subset: paragraphs, emphasis, inline links and subheadings, checked when the site builds and scoped to `src/content/work` so Logs can use full Markdown. Images inside a write-up are not supported; long-form writing with images belongs in Logs.

## Considered Options

- **MDX**: the write-ups need no components, and MDX would let arbitrary JSX into what should stay a Markdown subset.
- **A YAML or JSON data collection, or a typed TS module**: each puts the write-up back into a string.
- **TOML frontmatter (`+++`)**: Astro parses it, but the docs never show the fence, TOML has no `null`, and editors and Prettier handle YAML frontmatter better. Astro parses YAML frontmatter as YAML 1.2, so `no` stays a string.
- **An `order` number in each project**: renumbering on every move, and holes after a delete.
- **A numeric prefix on folder names**: reordering renames folders, and the prefix leaks into the URL.
- **Platforms as their own content collection, referenced from each project**: Astro doesn't guarantee a collection's order, and `reference()` doesn't check that its target exists.

## Consequences

- Adding a project takes two steps: its folder, then its line in `platforms.json`. The build fails until both exist.
- A Platform is only a name inside `platforms.json`. Nothing links to a Platform, so it has no id and no page.
- Hiding a project without deleting it is not supported. If drafts are ever wanted, they are a new decision, not a gap in `platforms.json`.
- Video in a gallery is out of scope. Animated WebP is allowed.
