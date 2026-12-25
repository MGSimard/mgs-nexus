---
name: animus-intent
description: Interview the user about what a page or feature is for, then write it down as its intent. Use when the user starts something new, asks to be grilled or interviewed about an idea, changes what something is for, or settles what a term means.
---

# Intent

An intent says what a page or feature is for, in the user's words. It outlives the code: a newer model should be able to throw the page away, read the intent and build something better.

Intents live in `docs/intent/`, one short file per page or feature, named after it (`stack.md`). Markdown inside `src/pages` becomes a page on the site, so keep them out of there.

## 1. Look first

Read the intent if there is one, `GLOSSARY.md`, and whatever the user pointed at. Find every fact you can by yourself, so that all you bring the user is decisions.

## 2. Interview

Ask in numbered rounds. A round holds only the questions that can be answered now; one that hangs on another answer waits for the next round. Give each a recommended answer, worded so that "yes" accepts it.

Find out who it's for, what they should come away with, how it should feel, and what it must not turn into. When a question can only be settled by seeing it, suggest `animus-ui-prototype` and carry on afterwards.

This step is done when nothing left open would change what gets built, and the user has agreed with your summary of it.

## 3. Write it

```markdown
# Stack

One sentence: what this is for, and for whom.

- What is true for the visitor when it works.
- How it should feel.

**Not this:** what the user ruled out.
```

Keep a line only if it would still be true after the page was rebuilt from scratch. Layouts, components, sizes and libraries fail that test. Ruled-out ideas belong here because the next model will otherwise suggest them again.

Keep the whole thing short enough to read in half a minute.

The final words are the user's. Show them the exact text and save it once they agree, and do the same for every later change. An intent that was saved before they agreed opens with `Draft, not confirmed yet.`, and it's a guess until that line is gone.

## 4. Carry on

If the user wants it built and it fits in this session, build it here. If it doesn't, suggest they run `animus-build`.

## Where everything else goes

- What a term means: `GLOSSARY.md`, below.
- How the site looks and sounds: `DESIGN.md`.
- A trap in the code: a comment right next to it.
- Why something changed: the commit message or pull request.

## Glossary

Update `GLOSSARY.md` as soon as a term is settled, in the format already there: one or two sentences on what it is, other terms in bold, and an `_Avoid_:` list of the words people would otherwise reach for. Add only words that mean something particular on this site, and leave out how they're built. When the user's word clashes with the glossary, or means two things, ask which they mean.
