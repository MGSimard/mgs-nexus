# Technical Approach

## Overview

The experience is intended to run as an interactive web-based game embedded within the existing website.

The visual approach prioritizes pre-rendered environments, with interactive elements and navigation handled through real-time web technologies.

## Environment Rendering

The objective is to maintain consistent architecture, composition, lighting and visual style across environments.

### Heliograph

**Settled.** Build and render Adventure in [Heliograph](../../../../../tools/heliograph/README.md), a tool in this repository for making the game. It's a Windows application written in Blood, C and HLSL. Start with **Direct3D 12** on the Radeon RX 6600 XT. The website plays the exported game. It doesn't need the editor or its graphics API.

Heliograph combines painted material maps with procedural finishes.

The [plan](../../../../../tools/heliograph/PLAN.md) says what's decided and what we build next. Two studies go deeper: the [renderer](heliograph-research.md), and [puzzles, pictures and saves](helio-research.md).

### Image-Based Environments

Potential techniques:

- Fixed-resolution background images.
- 360° panoramic images.
- Layered image compositions.
- Depth maps.
- Foreground and background separation.
- Image sequences for environmental transitions.

### Spatial Accuracy

- Maintain accurate depth information.
- Preserve consistent object placement across camera perspectives.
- Ensure navigation points correspond to actual environmental geometry.
- Avoid inconsistencies between adjacent viewpoints.

## Sound

**Settled.** Use original, locally generated audio. Do not download or use anyone else's audio, including recorded room responses.

[Heliograph](../../../../../tools/heliograph/README.md#sounds) makes the effects, ambience, music and echoes in Blood and plays them in its editor. Keep two versions of each sound, **Clean** and **1993**.

## Interactive Elements

Potential implementation:

- HTML-based interaction overlays.
- Coordinate-based hotspots.
- Image-layer interactions.
- Object inspection views.
- Real-time UI elements.
- Interactive environmental mechanisms.

## State Management

Game progression must persist between sessions.

### Proposed Storage

- localStorage for local progress persistence.
- Store puzzle completion states.
- Store unlocked environments.
- Store collected items, if applicable.
- Store narrative discoveries.
- Store relevant interaction states.

Preserve the evidence a player creates separately from what they have learned about it. In the [crossing example](../gameplay/puzzles-and-interactions.md), the arrival punch must still be there when the player returns hours later. Discovering the branch archive changes what that mark means to the player. It should leave the register itself untouched.

### Open Questions

- Should progress be synchronized across devices?
- Should multiple save slots exist?
- Should the player be able to reset their progress?
- How should version changes affect existing saves?

## Performance

Considerations:

- Optimize large background images.
- Lazy-load environments where appropriate.
- Avoid loading all environmental assets simultaneously.
- Keep navigation transitions responsive.
- Minimize unnecessary real-time rendering.
- Consider image compression and resolution scaling.

## Asset Pipeline

**Working direction.**

1. Finish the writing and storyboard each section.
2. Make images for style and mood. Levels aren't built from them.
3. Build the whole map in Heliograph with AI, then work it into playable levels.
4. Switch between fixed cameras to play through the game before rendering anything final.
5. Render the shots, with depth maps and supporting image layers.
6. Import them into the website and add hotspots and navigation.
7. Test visual consistency and spatial accuracy.

## Open Questions

- What handles navigation and interaction on the website?
- Should panoramas use a dedicated rendering library?
- How should image-based depth information be interpreted?
- What image formats and resolutions are appropriate?
- How should environmental animations be implemented?
- How should assets be organized and loaded?
