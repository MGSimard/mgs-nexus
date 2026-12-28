---
name: animus
description: Which Animus skill to run next.
disable-model-invocation: true
---

# Animus

Animus is Latin for intent: the reason a thing was made, and the will that keeps it going. Work starts from what a page or feature is for. The code is one way of getting there, and it can be replaced.

Look at where the user is, name the one skill to run next, and say why in a sentence. Read that skill's `SKILL.md` before describing what it does.

| Where the user is | Skill | Who starts it |
| --- | --- | --- |
| Has an idea, or something exists and nobody wrote down what it's for | `animus-intent` | User or agent |
| Has a page that works but should be better | `animus-improve` | User or agent |
| Knows what they want and it's too big for one session | `animus-build` | User |
| Has a change that needs a second look | `animus-review` | User or agent |
| Is adding, changing or cleaning up tests | `animus-testing` | User or agent |
| Is opening or merging a pull request | `animus-pr` | Agent |
| Is changing a skill or `AGENTS.md` | `animus-write` | Agent |
| Has a question that takes a lot of searching | `animus-research` | User |
| Wants a post from X kept in Bookmarks | `animus-bookmark` | User or agent |

New work usually goes intent, build, review, pull request. A small change to something whose intent is already written needs no skill, and neither does a bug: the user just says what they want or what's broken.

## The interface

Work on the interface goes intent, prototype, design, polish, review, pull request. The user can start at any step, and most days start at design. The user or an agent can start all of these.

| Where the user is | Skill |
| --- | --- |
| Can't pick a direction without seeing a few, or only has a mood | `animus-ui-prototype` |
| Has a design question or wants something changed | `animus-ui-design` |
| Likes the look and wants it finished | `animus-ui-polish` |
| Wants to know what's wrong with a page | `animus-ui-review` |
| Wants to know what content would break it | `animus-ui-stress-test` |
| Settled a rule for every page | `animus-ui-system` |
| Is about to go public | `animus-ui-launch` |

These cover one part of the interface each, and agents open them alongside the ones above: `animus-ui-motion`, `animus-ui-mobile`, `animus-ui-accessibility`, `animus-ui-forms`, `animus-ui-color`, `animus-ui-typography`, `animus-ui-performance`.
