---
name: animus-ui-system
description: Record design rules in DESIGN.md and its topic files. Use when the user settles how something should look on every page, asks to write a choice down, or wants design docs created or updated.
---

# UI system

Whoever reads these docs next has never seen the site. Whatever they leave out gets guessed, and a guess looks just like a decision.

1. **Check that it's a rule.** Record what the user settled. When they liked something on one page and it isn't clear that it should hold on others, ask.
2. **Read the code first:** the tokens, the component with its variants, and two or three places that use it.
3. **Put it where someone doing that work would look.** `DESIGN.md` holds the character of the site, the few rules for every change and the list of topic files. Everything else goes in a topic file, once.
4. **Write it as what's true now:**
   - Give the exact value. "Captions are `0.75rem`" can be followed, and "small captions" can't.
   - Add the reason in half a sentence when it isn't obvious, so the rule can stretch to cases it doesn't mention.
   - Leave out what was tried, what lost and when it changed. Git has that.
   - For a component, say what it's for, what to use instead, and which variants exist, adding that there are no others. Show one right and one wrong example from real code.
   - Draw a choice between three or more options as a tree.
5. **Tell the user where the code breaks the new rule**, and leave that code alone unless they ask.

This is done when every name and value you wrote can be found in the code.
