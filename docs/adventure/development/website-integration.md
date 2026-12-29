# Website Integration

## Overview

The experience is accessed through a hidden functionality embedded within the root landing page of the existing website.

It should feel like discovering an unintended or undocumented feature of the website rather than navigating to a conventional game page.

## Access

### Entry Point

- Render the landing image in Blender from the finished game environment. Choose the clickable detail then. The [first playable view](../concept/creative-direction.md#entering-the-image) continues the scene.
- Discovering and activating it launches the experience.
- The entry point should not be immediately obvious.
- The Map keeps its ordinary purpose. Visitors can reach every section without finding the experience.

### Arrival

Finding the entrance is the visitor's discovery. Leave open how long the world has been running when they arrive and what set it in motion. A boot sequence, AI designation or explicit initialization message here would give away the [late revelation](../propositions/1-the-interrupted-run/narrative-progression.md) and suggest that the visitor caused the reboot.

### Accessibility

- The experience should not be exposed through a conventional navigation menu.
- Avoid advertising its existence through the website's regular content.
- The experience should not be indexed as a standalone search result.

## URL Handling

- Prefer keeping the experience within the root landing page.
- Avoid exposing a directly accessible, discoverable game URL.
- If internal routes are necessary, prevent them from appearing in search engine indexes.
- Consider direct-access behavior and session handling.

Note: Search engine exclusion and obscured access are separate concerns. A robots.txt rule alone does not make a URL inaccessible or private.

## Presentation

Potential approaches:

- Replace the landing page with the experience.
- Display the experience as a full-screen layer.
- Transition into the experience without a conventional page reload.
- Preserve the visual language of the website during the transition.

## Persistence

- Save game progression through localStorage.
- Preserve progress when navigating away from the experience.
- Restore the previous state when the experience is reopened.
- Returning to a saved game continues the same investigation. Reloading the page carries no implication that the simulation has restarted again.

## Open Questions

- What exactly triggers the hidden functionality?
- Should the entry point be discoverable through visual inspection or experimentation?
- Should the experience have an exit mechanism?
- Should the landing page change after completing the experience?
- Should the experience be accessible on mobile devices?
- Should the game support browser refresh without losing progress?
