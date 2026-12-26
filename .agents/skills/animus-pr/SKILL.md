---
name: animus-pr
description: Describe a pull request and merge it. Use when opening or merging a pull request, or rewriting its description.
user-invocable: false
---

# Pull request

Write the description for someone who wasn't there. They should understand the change, believe it works and know what merging it risks, all within a minute.

```markdown
## What changes

What a visitor, or the next person editing, will notice.

<the smallest picture that makes it clear>

## Proof

What was checked, and what it showed.

## Risk

**Undoing it:** easy, or hard because…
**Could break:** …
```

**What changes.** Use the words in `GLOSSARY.md`. If the change serves a line of an intent, quote it. If it changes an intent, show the old wording and the new. Pick one picture that fits:

- how it looks: before and after screenshots
- how the code is put together: a few lines of diff, cut down to the shape
- how fast it is: a table of before and after, with what got slower in it too
- files that moved: a small tree
- parts that talk to each other: a Mermaid diagram

**Proof.** List only checks that were really run, with their results. A result only holds for the version it came from, so if the code changed after that, say so. If nothing was run, write "Not checked". Don't start a check just to fill this in.

**Risk.** Merging to `master` puts the change live straight away. A revert brings back code, but not a URL people have saved, or anything feeds, search engines and link previews have already copied.

Close the issues it finishes with `Closes #12`.

CI rejects a pull request that mixes the testing rules with anything else. `scripts/check-rule-changes.ts` lists those files. Split them out before opening, or tell the user the check will fail.

## Merging

Merge when the user asked for it and every check has passed. GitHub only requires `check`, so auto-merge wouldn't wait for the browser tests.

When the site works and only a browser test fails, cut that test and merge. Each repair costs another full run, which only a test marked `Good test:` is worth.
