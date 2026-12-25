---
name: animus-review
description: Review a change against its intent, then against this repo's rules. Use when the user asks for a review of a branch, a pull request or uncommitted work, or asks whether a change does what it was meant to.
---

# Review

A change can follow every rule and still miss the point. So each question gets its own reviewer, and their findings stay separate. To review a page or the whole site as it stands, use `animus-ui-review` instead.

A review reads and reports. Change code only if the user asked for fixes too.

## 1. Settle what's being reviewed

Use the starting point the user named. Otherwise, use `master` on a branch, and `HEAD` for uncommitted work on `master`.

The change is `git diff --merge-base <starting point>` plus the new files from `git ls-files --others --exclude-standard`. Make sure it isn't empty. Several sessions often share this folder, so if the diff holds unrelated jobs, ask which one to review.

## 2. Send out the reviewers

Start the subagents at the same time, each with a fresh context and the commands above. Tell each one to leave out what `DESIGN.md`, the intent or the user has already settled, even where it would have chosen differently.

- **Intent** gets the intent of every page the change touches, plus the issue if there is one. It reports which lines the change misses or works against, and what it adds that nobody asked for, quoting the line each time. If a page has no intent, it says so and uses the issue or the user's request.
- **Rules** gets `AGENTS.md` and everything `AGENTS.md` says to read for this kind of work. It reports each broken rule with the rule quoted, then anything harder to follow than it needs to be: repeated logic, misleading names, options nobody uses, leftovers. It leaves out what lint and types already catch.
- **Interface** goes along when the change can be seen. It follows `animus-ui-review` on the pages the change touches.

## 3. Check, then report

Open the code behind every finding and drop the ones that don't hold up.

Report **Intent** first, then **Interface**, then **Rules**, worst first in each. For each finding, give the file and line, what's wrong, and what a visitor or the next person editing would run into. Finish with the one to fix first.
