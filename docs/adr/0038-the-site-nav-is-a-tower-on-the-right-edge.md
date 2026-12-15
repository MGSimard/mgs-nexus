# The site nav is a tower on the right edge

Every page except the landing page and the 404 page reserves one narrow column on the right, the Tower, and gives the rest of the window to its content. It replaces the header bar, the tabs on the Work pages and the rail on the Intel pages. The column holds the Menu button, then the section's pages. The Work lists show Web and Game. A Dossier shows only the link back to its own Discipline. Intel shows Resources, Bookmarks and References.

Web and Game are solid icons (ADR-0029), a globe and a D-pad. They differ from the window and gamepad that mark Launch on a Dossier, because both can be in the column at once. Every icon in the column, including a Dossier's Launch and Source, shows its name in a ui-sdk Tooltip to the left of the column, 600ms after the pointer rests on them, or at once on keyboard focus or when moving from another one. On touch there is no tooltip, and the icons carry no captions.

Resources, Bookmarks and References are solid icons too, each drawn from what its page saves. Resources is `://`, the part every link shares. Bookmarks is a bookmark ribbon with an eye cut into it, because a post is saved for what it shows. References is a camera aperture, for imagery.

Everything below the Menu button scrolls as one list when the window is too short for it. Nothing in it shrinks: icons stay square, and a tall button keeps 1.5rem of space above and below its label. The scrollbar is hidden, and each edge that has more fades. The Menu button always stays in place.

Below the page links the column adapts to the page and holds that page's main controls:

- **Work's Web and Game pages, and References**: nothing more. The project card on Web and Game links only to the Dossier, which has Launch and Source.
- **A Dossier**: Launch and Source, as icons, each only when the project has it. There is no separate Back button: the red Web or Game square shows a back arrow instead of its icon, is named "Back to Web" or "Back to Game", and returns to the list with the same project selected.
- **Stack**: one solid icon per section of the page, each a link to that section. Every section in view is red, not only one, because several short sections fit on a screen and the last ones can never reach its top. When the column scrolls, it keeps the red icons in sight as the page moves.
- **Resources and Bookmarks**: one tall light button, `Search`, which reads `Filtered` while a search or tag is on. It opens the search field and the tags. It has no keyboard shortcut.
- **A reference page**: the red References square becomes the back arrow, named "Back to References", as on a Dossier. Below it, a tall button with the reference's name, or `Links` when the column would have to scroll to fit the name. It opens the reference's credit links and nothing else. A reference without links has no tall button.

Both tall buttons carry an arrow after their label. It points left, where the panel opens, and flips while the panel is open.

The panel opens to the left of the column, over the page. Tags are bars: a longer bar means more of the results on show have that tag, so no number is needed (ADR-0037). Enter in the search field adds the first tag that matches the last word typed, marked by a light edge, and Backspace in an empty field removes the last tag.

The panel is an inline ui-sdk Popover, which handles focus, Escape, and closing on an outside press or when focus leaves. A backdrop catches the outside press, because the bars have different lengths and a near miss beside a short one would otherwise open the link underneath.

Values: column 4rem wide, 3rem under `52rem`; 2px gaps, with 1rem below the Menu button on every page and above a Dossier's Launch and Source; panel up to 34rem wide, with the bars held to 62% of it under `52rem` so the results stay visible beside them; bars slide in over 280ms on `--ease-out-quint`, 8ms apart, and out over 160ms. Opening from the keyboard is instant.

On Work's Web and Game pages the project list sits beside the column, on the right, with its scrollbar on its left side. The list, the project card's buttons and the page links are then within a short move of each other, and the image takes the left side uninterrupted. The keyboard still reaches the list before the project.

The GUEST link (ADR-0012) is gone. The Menu's MGSIMARD title links home instead.

Chosen from three /emil-prototype rounds on the Intel navigation, then used for the whole site.

## Considered Options

- **The Tower on Intel only, with the header bar elsewhere**: two navs to learn on one site.
- **Previous and next links, with a list of the page's sections, on reference pages and Dossiers**: built and dropped. References and the Work pages already show everything to pick from, and the panel is for the page's main controls.
- **Resources, Bookmarks and References as text**: built first. Beside Web and Game's icons, the two sections looked like different navs.
- **Other icons for the Intel pages**: for Resources, a chain link, map marker, data chip, plug, pointing hand, filing cabinet and spider. For Bookmarks, a speech bubble, quote marks and a signal mast, which are about what people say. For References, a picture frame, stacked prints, moth, colour swatches and a tracking marker.
- **A separate Back button on Dossiers**: the red square already links to the same list, so a second button repeated it. Four places were compared. After Launch and Source, it moved with the links a project has. Before them, it took the first spot from Launch. Alone at the bottom, it was far from the other controls and can shift on phones. Filling the rest of the column, it was the largest thing there for a secondary action.
- **The left rail and page header of ADR-0035**: they took 20rem of width and a row of height from every page.
- **Round one, different places for the nav**: Topline (one thin bar), Spines (full-height page labels), Deck (a bar along the bottom), Headline (oversized page names) and Wheel (a quarter dial in a corner). Wheel led on to the idea kept here: fixed page links with a page-specific extension beside them.
- **Round two, variations on the wheel**: Dial, Arms, Helm and Lattice. Opening the search only on request was kept. The round shapes were not.
- **Round three, other shapes for the same idea**: the wheel again, Keypad (a block of keys), Blades (slanted strips) and Curtain (a sheet from the top).
- **Placing it at the bottom of the screen**: closer to the thumb, but elements fixed to the bottom can shift on mobile browsers as their toolbar collapses. The top right stays put.

## Consequences

- The column is always there, so phones lose 3rem of width on every page that has it.
- The document scrolls, and it always reserves room for the scrollbar so the column doesn't shift between short and long pages.
- The panel needs JavaScript. Without it there is no search, and a reference's own links can't be reached. Links under section titles still work.
- A long tag list scrolls and fades at its lower edge. Browsers without scroll-driven animations get no fade, there or on the column.
- A page that needs its own main controls puts them in the column, not in a second bar.
- Home is one step further away: open the Menu, then press its title.
