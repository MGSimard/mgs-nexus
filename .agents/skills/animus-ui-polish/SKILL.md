---
name: animus-ui-polish
description: Finish a look the user already approved. Use when the user asks for polish, or says something looks unfinished, generic or AI-made.
---

# UI polish

Polish finishes a look the user already approved, so keep that look. If a fix would change it, ask first.

1. **Take things away before you add any.** Go over everything on the screen and ask what would break without it. If the answer is nothing, remove it: a second label, a line that spacing already draws, an effect on top of an effect. Go round twice, because each removal shows up the next.
2. **Replace what nobody chose.** Some things show up because every AI-made site has them: a purple gradient, glowing edges, glass with nothing behind it, three equal cards with an icon on top, a badge above the heading, sections that fade in on scroll, a headline any rival could use. Put something from this content in their place.
3. **Use the page** wide, narrow and short, then with only the keyboard. Go through [craft.md](craft.md) as you do, and fix what fails.
4. **Finish the small things:**
   - Things look centred, even when the numbers say otherwise. A play triangle sits a little towards its point, and the side of a button with an icon needs less padding than the side with text.
   - Text keeps its weight in every state, because bold is wider and pushes its neighbours.
   - A number that changes in place has fixed-width digits.
   - Decoration can't be pressed or selected.
   - A saved choice is already there on the first frame.

This is done when every line of `craft.md` that applies to the page holds. Tell the user what you removed and what you fixed.
