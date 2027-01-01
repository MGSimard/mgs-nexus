---
name: animus-write
description: Write instructions for agents. Use when creating or editing a skill, AGENTS.md or a file in docs/agents.
user-invocable: false
---

# Writing for agents

Whoever reads this next is probably a better model than you. Tell it what you want and why, and leave the how to it, unless the how is the point.

- **Every line has to change what the agent does.** If a good model would do the same without it, delete it.
- **Give the reason for a rule**, in half a sentence. It lets a newer model see when the rule no longer applies.
- **Say what to do.** Naming the wrong move puts it in the agent's head. Save "never" for things that do real damage, and put the right move beside it.
- **End each step on something you can check**, such as "every line of the intent holds". "Understand the page" never ends, so it gets skipped.
- **Say each thing in one place** and point to it from the others. Leave out what the agent can look up in one step, such as the scripts in `package.json`.
- **Move what only some cases need into a second file**, linked from the step that needs it, with the condition for opening it.

## Descriptions

The description of a skill that agents can start is loaded in every session, so each word costs. Say what the skill does, then "Use when", with one trigger per case, in words the user would really say.

Codex shows agents only the names of skills. So the name has to say what the skill does, and the list in `AGENTS.md` says when to open it.

## Who starts a skill

| Who | When | How |
| --- | --- | --- |
| User or agent | The default | Nothing to add |
| User | It files issues, costs a lot, or is a menu | `disable-model-invocation: true`, and `allow_implicit_invocation: false` under `policy:` in `agents/openai.yaml` for Codex |
| Agent | It's a step inside other work, never a request | `user-invocable: false`, which hides it from Claude's slash menu |

Agents can't start a skill that only the user can. When one skill hands over to another, check that it's allowed to.

## Where skills live

Write in `.agents/skills/`. `.claude/skills` is a link to it that `pnpm install` makes, so there's no second copy to update.

Skills in the Animus suite start with `animus`, and the ones for the interface with `animus-ui`. Name standalone skills after what they do. `skills-lock.json` lists only skills installed from someone else's repo, so ours stay out of it.

When you add, rename or remove an Animus skill, update the table in `animus`. If agents can start it, update the list in `AGENTS.md` too, because that list tells them which skills to open.
