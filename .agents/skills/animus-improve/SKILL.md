---
name: animus-improve
description: Judge an existing page or feature against its intent, then fix or replace it. Use when the user asks to improve, redesign or rethink something that already exists, or asks what's wrong with it.
---

# Improve

The intent is fixed and the code isn't. Keep it, fix it or replace it, whichever gets closest to the intent.

## 1. Read the intent

It's in `docs/intent/`. If there isn't one, or it's still a draft, run `animus-intent` first, because without it you'd only be polishing what's there.

## 2. Judge the page before you open its code

Code read first makes the current version look like the only one possible. So look at the page the way a visitor gets it, wide and narrow, in a browser or in screenshots from the user.

Go through the intent line by line and note whether the page delivers each one. Then note what the page does that no line asks for.

## 3. Say what you'd do

Ask yourself: starting today from the intent alone, would I build this? Tell the user where the page falls short, worst first, and whether you'd fix or replace each part. If a replacement could go several ways, show them with `animus-ui-prototype`.

Then go ahead, whether it's a fix or a replacement. Wait for a yes only if the change would overwrite uncommitted work, which git can't bring back, or change what the page is for.

## 4. Read the code, then change it

Read `DESIGN.md` as `AGENTS.md` asks. Comments in the code mark traps: carry each one into the new version, or make sure it no longer applies. Git history explains how the page got here, and doesn't limit where it goes.

Replacing the code doesn't replace the look. Keep the style the user settled on and build on it, because to them a plainer page is a step back even when every line of the intent holds.

Delete what you replaced in the same change.

This is done when you've gone back through the intent and every line holds, or you've told the user which ones don't.

If the work shows that the intent itself is wrong, propose new wording and leave the file alone until the user agrees.
