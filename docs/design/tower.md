# The Tower

The Tower is the site's only navigation, and it holds each page's main controls. It is `4rem` wide, `3rem` under `52rem`, and that width is `--tower-width`. `SiteNav` draws it, and `PageLayout` puts it on the page.

From top to bottom it holds the Menu button, the section's pages, then whatever the page puts in the `panel` slot, in this order: `TowerActions`, then `TowerPanel`.

## Which part

```
What does the page need in the Tower?
├── Nothing beyond the section's pages → leave the slot empty (Work's lists, References)
├── Links to its own sections → TowerAnchors
├── Links out of the page: launch, source, RSS → TowerActions
├── Search, or search and tags → TowerPanel label="Search"
└── A list of links about the page's subject → TowerPanel named, with TowerLinks
```

A page has at most one `TowerPanel`. Its script handles one, and its tall button fills the rest of the column.

## TowerActions

Use for links out of the page. For a link to a place on the same page use `TowerAnchors`. For the main way onward use `ProgressLink`.

Takes `actions`: `label`, `href`, `icon`, and `newTab`, which defaults to true for an `http` address. Show an action only when it exists. Never show one greyed out.

```astro
<!-- Correct, from the Dossier -->
{actions.length > 0 && <TowerActions slot="panel" actions={actions} />}

<!-- Incorrect: the red Web or Game square already goes back -->
<TowerActions slot="panel" actions={[{ label: "Back", href: "/work/web", icon: "back" }]} />
```

**Back** is a prop of `PageLayout`, not an action. `back={href}` turns the matching red square into the back arrow and names it "Back to …".

## TowerAnchors

Use for the sections of one long page. Stack is the only user. Takes `label` and `anchors` (`name`, `id`, `icon`). Every section in view turns red, not only the top one.

## TowerPanel

Use for controls that need more room than a square. It opens to the left, over the page. Props: `label` (the button's word), `title` (the panel's name for screen readers) and `named`, for a label that is a name and may not fit, which falls back to `Links`.

```astro
<!-- Correct -->
<TowerPanel slot="panel" label="Search" title={`Search ${intelPages.resources.name}`}>
  <ListFilter tags={tags} />
</TowerPanel>

<!-- Incorrect: a search field on the page -->
<main>
  <input type="search" />
</main>
```

To put your own content in a panel, use the attributes it styles: `data-panel-row` for a full-width row, `data-panel-list` for a scrolling list, and `data-bar` with `--i` for each bar.

## Search and tags

A filtered list uses these four together. Leaving one out breaks the filter or flashes the whole list on load.

| Part                     | Where                                                      |
| ------------------------ | ---------------------------------------------------------- |
| `ListFilterGate`         | `slot="head"`                                              |
| `ListFilter`             | inside `TowerPanel label="Search"`                         |
| `ListResults`            | around the list. It holds the empty state and Clear search |
| `filterItem(text, tags)` | spread on every item, from `src/lib/list-filter.ts`        |

`ListFilter` shows "14 of 57" only while a filter is on, and the button's word changes to `Filtered`. Tag bars show how common a tag is by length, so they carry no number.

Logs use `LogArchive` in the panel instead, because it searches full text.

## Adding a page or a section

- **A page in a section**: add it to that section's `pages` in `src/components/SiteNav.astro`, with a solid icon. Intel's pages are in `src/lib/intel.ts`.
- **A section**: add it to `SECTIONS` in `src/components/SiteNav.astro`, which also gives it a Menu tile, with its picture from `pnpm menu-pictures` (`docs/design/icons-and-images.md`), and to `REGIONS` in `src/components/HeroNav.astro` for the Map. The Menu's script places four tiles, so a fifth needs a new layout.
