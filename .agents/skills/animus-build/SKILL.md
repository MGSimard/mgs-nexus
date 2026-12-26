---
name: animus-build
description: Build something from its intent, splitting big work into GitHub issues first.
disable-model-invocation: true
---

# Build

Start from the intent in `docs/intent/`. If there isn't one, or it's still a draft, run `animus-intent` first.

If the work fits in this session, build it here and skip the rest.

## 1. Split it

Break the work into tickets. Each one:

- works from end to end, so there's something to look at when it's done, however small;
- fits in one fresh session;
- names the tickets that have to land before it.

Cleanup that makes the rest easier goes first. A change that touches everything at once, such as swapping a shared component, goes in three stages: add the new one beside the old, move things over in batches, then remove the old one.

Show the user the list, with each ticket's title, what they'll be able to see when it's done, and what blocks it. Rework it until they agree.

## 2. File it

The repo is public, so filing an issue publishes it. Once the user agrees to the list, follow `docs/agents/issue-tracker.md` to create one parent issue that links the intent, a sub-issue per ticket, native blocked-by links between them, and the `ready-for-agent` label.

In each ticket, list what should be true when it's done. Describe behavior and leave out file paths, which go stale before anyone picks the ticket up.

## 3. Build it

This makes local commits, and commits run hooks, so get the user's yes before you start. Push only if they ask.

Worktrees see only committed work. Check `git status` first and tell the user about anything uncommitted that the tickets rely on.

1. Create one branch for the whole job.
2. Give each unblocked ticket to its own fresh subagent, in its own worktree cut from that branch. Run one ticket at a time, because each one builds and opens a browser. Point each one at the intent and its ticket, and let it read them itself.
3. Merge each ticket into the branch as it finishes, then start the ones it unblocked.
4. When all of them are in, run `animus-review` once over the whole branch and fix what holds up.
5. Remove the worktrees.

This is done when every ticket is merged and each line of the intent holds on the finished branch. Tell the user about any that don't.
