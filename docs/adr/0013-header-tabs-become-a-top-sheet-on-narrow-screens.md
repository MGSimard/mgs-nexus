---
status: superseded by ADR-0028 and ADR-0038
---

# The Header's tabs become a top sheet on narrow screens

Below 46rem the section tabs no longer fit beside the home link, so the **Header** shows a Menu button instead. It opens a ui-sdk Drawer from the top edge with one full-width display Button per section, the current one in the primary tone. The buttons show only the section's name; a line of description was tried and got cut off at 360px.

The page behind an open drawer is inert, and CSS hides the menu on wide screens, so the menu closes itself when the window widens past 46rem. Otherwise the page would stay locked with nothing visible to close. The section list scrolls inside the sheet on short screens, so Close stays in reach.

## Considered Options

The options were built side by side in a throwaway picker.

- **Takeover**: a full-screen menu of large section names.
- **Thumb**: a sheet from the bottom edge, with a Cancel button.
- **Loadout**: a slot grid from the right edge.

## Consequences

- The sections take one extra tap on narrow screens.
- The menu needs JavaScript. Without it, narrow screens have only the home link.
