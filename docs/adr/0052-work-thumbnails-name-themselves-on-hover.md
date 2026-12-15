# Work thumbnails name themselves on hover

On Web and Game, resting the pointer on a project's thumbnail for 300ms shows its title in a ui-sdk Tooltip above it. Once one is open, the next opens at once, so the list can be read by moving along it. The thumbnails are emblems and the title used to appear only after choosing one, so finding a project meant trying them in turn.

All thumbnails share one Tooltip. Its trigger is the art inside the list item, not the item, because the item already belongs to ui-sdk's Listbox (ADR-0024). Keyboard focus opens no Tooltip, since arrow keys select as they move and the project card shows the title. On touch, a tap opens the project's sheet, which is headed by its title.

ADR-0027's rejection of a title band across the selected thumbnail stands.
