# Brainstorm

Start with the [Adventure guide](README.md) for the current research, shared constraints and open questions. The [propositions](propositions/README.md) have four slots. The story on this page is proposition 1. See the [changelog](changelog.md) for its history.

## Overview

A first-person point-and-click puzzle adventure inspired by Myst and Syberia, set in a Neo-Derelict world.

The player discovers a way into the world from the landing page of the Nexus.

The player explores a seemingly abandoned environment through fixed camera perspectives, environmental interactions and interconnected puzzles. There are no enemies, combat encounters or initially explicit narrative objectives.

At first, the mystery is what happened to the people who lived here. Only much later does the player have reason to ask why this world is still running.

## Playtime

**At least an hour** for someone playing for the first time. There's no upper limit or required number of stages.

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

This describes the [candidate story](propositions/1-the-interrupted-run/story-premise.md#working-story-for-this-proposition). The player’s identity, the extinction and the restart remain open.

Late in the game, the player discovers that they are an artificial intelligence inside a simulation. Their original purpose remains unknown.

The creators face a brightening star. They simulate [life under permanent clouds](shrouded-world.md#10-why-the-simulation-exists) to learn whether a civilization can sustain planetary cooling for hundreds of generations.

The player has just learned the same truth that tore this civilization apart. The inhabitants discovered they were living in a simulation. As word spread, their conflicting responses led to a collapse that ended in their extinction.

In this version, the branch was classified as compromised and the run ended early. The inhabitants’ extinction leaves the long-term fate of the cooling system unresolved.

### The Reboot

**If the run was cut short, why is this world running again?**

Returning to familiar places lets the player match things they saw in the opening minutes with evidence from the end of the run. They can establish that the simulation resumed while still wondering how, why and whether anyone caused it.

The [reboot notes](propositions/1-the-interrupted-run/story-idea-&-mysteries.md#why-revisit-this-branch) explore what a researcher might learn by resuming this particular world.

### The Origin Reality

The player may be the last intelligence left by a vanished civilization, or their discoveries may still matter to someone outside. Both possibilities should remain credible through the ending. Even a deliberate instruction could outlive whoever issued it.

See [Story Premise](propositions/1-the-interrupted-run/story-premise.md) for what is established, [Narrative Progression](propositions/1-the-interrupted-run/narrative-progression.md) for when the player learns it and [Story Ideas & Mysteries](propositions/1-the-interrupted-run/story-idea-&-mysteries.md) for possible clues and explanations.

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

- Which part of [the settlement](shrouded-world.md#5-architecture) does the player encounter first?
- What kind of place does the player believe they're exploring before discovering the simulation?
- How do the buildings reveal which parts of the settlement predate the clouds?
- Which traces of ordinary life survived the crisis? Where can the player see that people disagreed over what to do?

### Narrative

- How does the player learn why the creators needed planetary cooling?
- How did the inhabitants prove their world was simulated? How did that knowledge spread?
- What turned the discovery into a crisis the civilization could not survive?
- What evidence could establish whether cooling still works?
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
