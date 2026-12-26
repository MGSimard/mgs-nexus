---
name: animus-ui-review
description: Use a page the way visitors do and report what's wrong with it. Use when the user asks for a review of a page, a component or the whole site, or whether something looks, works or feels right.
---

# UI review

A review looks and reports. Change code only if the user asked for fixes too.

If you built the page in this session, give the review to a subagent with a fresh context, because you'd see what you meant instead of what's there. For a whole site, give each section its own, one after the other, because each opens a browser.

## 1. Know what's settled

Read the page's intent, `DESIGN.md` and its topic files. Leave out whatever they or the user have already decided, even where you would have chosen differently.

If the user didn't name a page, review the ones the uncommitted changes touch.

## 2. Use it

Open it in a browser: wide, narrow, short, with only the keyboard, and with the longest and emptiest real content. Go through [craft.md](../animus-ui-polish/craft.md), then Judging in [animus-ui-design](../animus-ui-design/SKILL.md). Play any motion at a tenth of its speed, where a jump or two parts out of step are easy to see.

If you can't open a browser, read the code instead and say so.

## 3. Report

Open the code behind every finding and drop the ones that don't hold up.

Put what stops a visitor first, then what gets in their way, then what looks off. For each, say what the visitor runs into, the file and line, and the fix in one sentence. Finish with the one you'd fix first. If the page holds up, say that and stop.
