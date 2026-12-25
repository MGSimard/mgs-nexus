---
name: animus-ui-prototype
description: Build several working versions of a page, component or effect that the user can flip between. Use when the user asks for ideas, options, variants or a prototype, says to get creative, or can't settle something without seeing it.
---

# UI prototype

The user picks by flipping between real versions, so every version has to be a different idea. Three tints of one idea teach them nothing.

## 1. Look before you choose

- Read the page's intent and `DESIGN.md`. The versions can break the current layout, but not the intent.
- Open the references: the contact sheets in the `_sheets` folders of every set in `docs/references/`, because the best idea is often in the one nobody mentioned. Git ignores that folder, so from a worktree, open it in the main checkout.
- If it already exists, open it. It becomes version 1, unchanged, so the rest have something to be compared with.

## 2. Choose the directions

Build as many as the user asks for, or four plus the current one. For each, write down its name and its idea in a few words.

- Drop your first idea unless it beats the others. It's usually what every AI-made site already has.
- Rethink the structure in at least one, and take at least one further than the user would dare to ask. If they said to get creative, take all of them that far.
- When two differ only in colour, spacing or wording, replace one.

## 3. Build them

- Put them on a throwaway page, `/proto/<name>`, that nothing else imports. If the piece only makes sense inside a live page, switch versions there with `?v=`, in one marked block that comes out in one edit. Keep both out of commits, because `/proto` would go live with the site.
- Use the site's own fonts, colours and components, and ui-sdk for anything interactive.
- Fill them with real content: the longest title, the full list, the item with nothing in it.
- Everything works, at desktop and phone width. A dead button makes a good idea look bad.
- Show one version at a time, at full size and in its real surroundings.

The switcher is a small dark pill at the bottom centre with the version names, moved to the top if it covers the work. Number keys and the left and right arrows switch at once, `R` replays an entrance, and `?v=` survives a reload. Keys do nothing while the user is typing in a field.

## 4. Hand it over

Give the link and a table with each version's name, its idea, when it's the right choice and what it costs. Say which one you'd pick and why, then end your turn.

## 5. Follow the answer

| The user says | Do this |
| --- | --- |
| `keep <version>` | Build it in and clean up, below |
| `riff <version>` | Make it version 1 and build a new set around it. The others go, unless the user names one to keep |
| `mix` or parts of several | Build one version that joins them and add it beside the originals. Where two parts clash, say how you settled it |
| `tune <version>` | Put its open numbers on sliders, with a button that copies the values |
| `more` | Add new directions, none close to one they've seen |

If two rounds go by and nothing is kept, or the user only has a mood to go on, stop making versions and follow [generator.md](generator.md).

## Keep

1. Build the chosen version into the real page, following the site's conventions.
2. Compare the page with the prototype, side by side. Spacing, motion and small details get lost in the move, and the user picked those too.
3. Delete the prototype page, its files and the marked block in the same change. The user shouldn't have to ask.
4. If the choice sets a rule for other pages, record it with `animus-ui-system`.

This is done when the page matches what they picked and a search for `proto` finds nothing left from this run. From here, the user's tweaks follow the loop in `animus-ui-design`.
