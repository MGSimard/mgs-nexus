# Technical Approach

## Overview

The experience is intended to run as an interactive web-based game embedded within the existing website.

The visual approach prioritizes pre-rendered environments, with interactive elements and navigation handled through real-time web technologies.

## Environment Rendering

### Pre-rendered Backgrounds

Potential approaches:

- Fully rendered environments using Blender.
- AI-generated environments using Blender geometry as spatial and compositional references.
- Hybrid workflows combining rendered geometry, generated imagery and manual compositing.

The objective is to maintain consistent architecture, composition, lighting and visual style across environments.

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
- Avoid distortions in generated imagery.
- Preserve consistent object placement across camera perspectives.
- Ensure navigation points correspond to actual environmental geometry.
- Avoid inconsistencies between adjacent viewpoints.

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

Potential workflow:

1. Develop environment geometry in Blender.
2. Establish camera positions and compositions.
3. Create materials, lighting and atmospheric conditions.
4. Render background environments.
5. Generate depth maps and supporting image layers.
6. Integrate interaction hotspots.
7. Implement navigation between viewpoints.
8. Test visual consistency and spatial accuracy.

## Open Questions

- Which rendering and interaction framework should be used?
- Should panoramas use a dedicated rendering library?
- How should image-based depth information be interpreted?
- What image formats and resolutions are appropriate?
- How should environmental animations be implemented?
- How should assets be organized and loaded?
