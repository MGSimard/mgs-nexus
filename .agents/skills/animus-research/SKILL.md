---
name: animus-research
description: Send a swarm of cheap agents to search widely, then synthesize what they find into one answer.
disable-model-invocation: true
---

# Research

Cheap agents search widely, then you work out what it all adds up to. The point is to find what neither you nor the user knew to ask about.

## 1. Search

Use 10 agents unless the user gives a number.

Run them on the first of these that T3's `orchestrator_capabilities` has, searching by name for any its short default list leaves out:

1. The newest DeepSeek Flash, at regular speed
2. The newest Claude Haiku
3. The newest GPT Luna, on high effort

Name the model in every `delegate_task`, because an agent with no model named runs on yours instead of a cheap one. Tell the user if you used a fallback, and stop and ask if none of the three is available.

Give every agent:

- **The whole question, in the user's own words.** Leave out your guess at the answer, or they'll only find support for it.
- **Its own place to look**, such as papers, source code, forums, forgotten blog posts, or another field that solved the same problem under a different name. If the question is about a known list, split the list instead, so every item has a reader.
- **Its limits.** It only reads, and it uses web search and fetch instead of a browser, because several browsers at once have crashed the user's PC.
- **What to report.** Everything it found that bears on the question, each with a link to a page it opened, then dead ends and any items it couldn't read. Background stays out, because you'll read every report in full.

This step is done when every agent has reported or is written down as a gap.

## 2. Synthesize

Do this yourself, because the user picked the model by calling the skill here.

Read every report in full, since a summary can drop the one finding that matters. Work out what they add up to together: what agrees, what conflicts, and which ideas from different places fit together.

Cheap agents sometimes cite pages they never opened. This step is done when you've opened the source behind every claim your answer rests on, and dropped the claims it doesn't support.

## 3. Answer

Lead with the conclusion in a few plain sentences. Then give the findings behind it with their links, how sure you are, and what wasn't found or covered. Report something nobody found as not found, since a search can't show that it doesn't exist.

If something is worth testing, say what to try and what result would change the answer. Build it once the user says yes.
