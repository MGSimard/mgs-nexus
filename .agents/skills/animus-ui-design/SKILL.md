---
name: animus-ui-design
description: Answer a design question or make a visual change. Use when the user asks how something should look, feel, move or read, asks what you think of it, or wants something on the screen changed.
---

# UI design

The user judges by looking. Get the change in front of them fast, and leave alone what they've already settled.

Read the page's intent, then `DESIGN.md` and its topic files for the work. They hold what's decided, so none of it is repeated here.

## Which job is it?

| The user | Do this |
| --- | --- |
| Asks what you think | Judge it, below. Give one pick and the reason for it, and change nothing yet |
| Knows what they want | The loop, below |
| Can't picture it, or wants options | `animus-ui-prototype` |
| Likes it, but it isn't finished | `animus-ui-polish` |
| Wants to know what's wrong with it | `animus-ui-review` |
| Settles something that should hold on other pages too | `animus-ui-system`, in the same change |
| Doubts the page itself | `animus-improve` |

## The loop

Make the change they described, say in a line where to look, and end your turn.

- They're waiting on every round. Performance, edge cases and docs come after they say it looks right.
- When a round changes several things, go through them one at a time, each with a picture before and after and a link to try it. A list of changes shows them nothing.
- Mention anything else you notice in one line, and leave it as it is.
- Let CSS do the layout, with grid, flex and container units. Hand-measured positions break at the next window size.
- If the third try at the same thing still doesn't land, small changes won't find it. Offer a prototype.

## Judging

- **One thing leads.** It stands out because everything around it is quieter, so turn the rest down before you turn anything up.
- **It belongs here.** A screen that could sit on any other site is the average of everything you've seen. Take its shape from this content: six small things make a list, and one big thing gets the room.
- **Closeness means belonging.** The space inside a group is smaller than the space around it, and anything that destroys sits away from the safe choice.
- **Names are the visitor's own words**, and a button says what happens when it's pressed.
- **Empty, loading, failed and full are all designed.** Whoever builds a page only ever sees it full.
