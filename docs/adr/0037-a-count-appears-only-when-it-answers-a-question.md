# A count appears only when it answers a question

Totals such as "8 items" kept appearing in page headers, navs and beside tags. They are easy to add and look like information, but nobody opens References to learn that it holds eight references: the eight covers are already on screen. Each one takes space and attention from the content, so pages, navs, tabs, tiles and tags carry no count.

A number stays when the reader needs it to act or to know where they are:

- **Search results**: "14 of 57" while a search or filter is on, in one place. It says whether the filter worked, and it goes away when the filter is cleared.
- **Position**: where you are in a sequence you step through, such as an image viewer, when nothing else shows it.
- **Content**: a number that is part of what was written, such as a date or a figure in a write-up.

Where the relative size of a group helps someone choose, as with tags, show it as a shape such as a bar, without the number.

## Considered Options

- **One total per page, in its header** (ADR-0035 until now): it still tells the reader nothing, and every new layout had to find room for it.
- **No counts at all**: a filter that leaves two rows and one that leaves two hundred look the same on the first screen, and a screen reader user hears nothing change.

## Consequences

- A screen reader still hears the result count, since it sits in a `role="status"` element that is empty when no filter is on.
- Resources and Bookmarks show their result count in the search panel, only while a filter is on (ADR-0038).
- The Log archive search shows no count: the matching titles are right below the field. Screen readers still hear it. Only "No matches" and a failed search show a message.
