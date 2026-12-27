# Brainstorm

See the [Adventure changelog](changelog.md) for the history of the concept. The [storyboard plan](storyboards/plan.md) maps four possible stories to their worlds and playable moments.

## Overview

A first-person point-and-click puzzle adventure inspired by Myst and Syberia, set in a Neo-Derelict world.

The player discovers a way into the world from the landing page of the Nexus.

The player explores a seemingly abandoned environment through fixed camera perspectives, environmental interactions and interconnected puzzles. There are no enemies, combat encounters or initially explicit narrative objectives.

At first, the mystery is what happened to the people who lived here. Only much later does the player have reason to ask why this world is still running.

## Core Identity

- First-person point-and-click exploration.
- Technological archaeology. Learning how a machine works reveals something about the people who built it.
- Monumental, unconventional architecture.
- A corporate-colonial, neo-industrialist world.
- A sense of post-occupancy and post-civilization.
- An underlying existential narrative.
- Deliberately ambiguous history and reality.

## Keywords

- Corporate-colonial
- Neo-industrialist
- Neo-derelict
- Brutalism
- Monumentality
- Post-occupancy
- Post-civilization
- Alien contamination
- Ambiguous history
- Technological archaeology
- Spatial disorientation
- Existential ambiguity
- Simulated reality

## References

| Material          | Type  | Interesting Concepts                                                            |
| ----------------- | ----- | ------------------------------------------------------------------------------- |
| Myst              | Game  | 360° panoramas, fixed camera nodes, node-based navigation                       |
| Syberia           | Game  | Static camera angles, 2D backgrounds, real-time 3D characters, navigation paths |
| Riven             | Game  | Mystery, discovery, environmental storytelling, interconnected puzzles          |
| Scorn             | Game  | Ambience, unexplained arrival, environmental storytelling, post-occupancy       |
| SOMA              | Game  | Ambience, existential horror, technological decay, scale                        |
| Blade Runner 2049 | Movie | Structures, atmospheric fog, weather, junkyards                                 |
| NaissanceE        | Game  | Monumental architecture, scale, spatial disorientation                          |
| Outer Wilds       | Game  | Lack of initial context, rediscovery, interconnected narrative                  |
| Prey              | Game  | Post-occupancy, environmental storytelling                                      |
| The Witness       | Game  | Observation, environmental puzzles, visual language                             |

See [Visual References](concept/visual-references.md), [Creative Direction](concept/creative-direction.md) and [World & Environment](concept/world-environment.md).

## Avoid

- Space stations and conventional spacecraft environments.
- Enemies and combat.
- Conventional horror tropes.
- Generic, sterile science-fiction interiors.
- Overly explanatory storytelling.
- Environments that feel like conventional industrial facilities rather than remnants of a larger civilization.

## Gameplay

- First-person point-and-click exploration.
- Fixed camera perspectives and interconnected navigation nodes.
- 360° panoramic environments where appropriate.
- Environmental puzzles and object interactions.
- Progress through observation and experimentation. A discovery in one location can make a familiar machine useful somewhere else.
- No enemies or combat.

See [Exploration & Navigation](gameplay/exploration-&-navigation.md) and [Puzzles & Interactions](gameplay/puzzles-&-interactions.md).

## Narrative

### Arrival

The player begins with no explanation of who they are, where they are or why they're there.

They piece together the routines of a vanished civilization from its buildings, belongings and machinery. A machine might finish a job somebody started long ago. For now, there is a perfectly ordinary explanation for that.

As more installations seem to recognize the player, the question becomes personal. What connects them to this place?

### The Revelation

Late in the game, the player discovers that they are an artificial intelligence inside a simulation. Their original purpose remains unknown.

The simulation was created by an external civilization to accelerate experimentation, allowing different simulated branches to develop and encounter possible solutions to an impending existential catastrophe.

The player has just learned the same truth that tore this civilization apart. The inhabitants discovered they were living in a simulation. As word spread, their conflicting responses led to a collapse that ended in their extinction.

The branch was classified as compromised and the run ended early. **The catastrophe the creators were watching for had yet to happen.**

### The Reboot

**If the run was cut short, why is this world running again?**

Returning to familiar places lets the player match things they saw in the opening minutes with evidence from the end of the run. They can establish that the simulation resumed while still wondering how, why and whether anyone caused it.

One possibility is that a researcher revisited the discarded branch and noticed a warning sign of the catastrophe weakening during the collapse. The run ended too soon to tell whether the change would last. This world might still have something to teach its creators.

### The Origin Reality

The player may be the last intelligence left by a vanished civilization, or their discoveries may still matter to someone outside. Both possibilities should remain credible through the ending. Even a deliberate instruction could outlive whoever issued it.

See [Story Premise](narrative/story-premise.md) for what is established, [Narrative Progression](narrative/narrative-progression.md) for when the player learns it and [Story Ideas & Mysteries](narrative/story-idea-&-mysteries.md) for possible clues and explanations.

## Development

### Technical Approach

- Pre-rendered environments, either rendered entirely in Blender or generated using AI with Blender geometry as spatial and compositional references.
- Consistent visual direction across all environments.
- Accurate depth maps or layered images for interaction and navigation. Avoid image distortions.
- Progress persistence through localStorage.

### Website Integration

- Experience accessed through a hidden functionality in the root landing page.
- Not directly exposed through a discoverable URL.
- Not indexed by search engines.

See [Technical Approach](development/technical-approach.md) and [Website Integration](development/website-integration.md).

## Open Questions

### World

- What exactly is the environment the player explores?
- Is it a physical location, a simulated representation or something in between?
- What civilization created the structures?
- Which traces of ordinary life survived the crisis? Where can the player see that people disagreed over what to do?

### Narrative

- What is the impending catastrophe?
- How did the inhabitants prove their world was simulated? How did that knowledge spread?
- What turned the discovery into a crisis the civilization could not survive?
- Is the catastrophe still approaching? What evidence could the player use to find out?
- How much can the player reconstruct about what caused the reboot?
- What would count as evidence of an observer in a world where time can run at a different rate?
- Was the player's initialization accidental or deliberate?
- Does the player eventually discover a potential solution?

### Gameplay

- How interconnected are the environments?
- What types of puzzles best fit the world?
- How much freedom does the player have to explore?
- How is narrative information distributed throughout the experience?

### Ending

- What is the final discovery?
- Does the player have the opportunity to influence anything beyond their simulation?
- What can the player accomplish after the revelation, even if they never learn whether anyone outside benefits?
