---
name: animus-ui-mobile
description: Make pages work and feel right on a phone. Use when something is wrong on a phone, or when building a bottom sheet, a carousel, a swipe or a full-screen layout.
---

# UI mobile

Ask what the device can do with `(hover: hover)`, `(pointer: coarse)` and `env()`. Its width and its browser's name don't tell you, since laptops have touch screens and tablets have mice.

Taps, tap targets and small windows are in [craft.md](../animus-ui-polish/craft.md). For the rest, go by the cause, because a desktop browser in phone mode doesn't show most of these.

| What happens | Why, and the fix |
| --- | --- |
| The bottom of the layout is under the address bar | `100vh` is measured as if the bar weren't there. Use `100dvh`, or `100svh` where a change in height would make the page jump |
| The page zooms in when a field gets focus | Its text is under 16px. Make the text bigger and leave zoom on, because people need it |
| The page moves during a sideways swipe | The browser is scrolling too. `touch-action` lists what the browser keeps, so a sideways swipe needs `pan-y`. Use `none` only where nobody has to scroll past |
| The page behind a sheet scrolls | Set `overscroll-behavior: contain` on the part that scrolls |
| Pulling down reloads an app that never scrolls | Set `overscroll-behavior: none` on the root |
| Something sits under the notch or the home bar | Pad it with `env(safe-area-inset-*)`. Without `viewport-fit=cover` in the viewport tag they're all 0, except the bottom one in Chrome on Android, which draws the page under the gesture bar once you scroll |
| The keyboard covers the field | Add `interactive-widget=resizes-content` to the viewport tag and size the layout in `dvh` |
| The keyboard opens by itself | Something gave a field focus. Do that only with a mouse, or when the user pressed something to type |
| Holding a button selects its label | Set `user-select: none` on controls, and never on text people might copy |
| A video opens full screen or won't start | It needs both `muted` and `playsinline` |
| A heading is hidden under a fixed bar after a jump | Give it `scroll-margin-top` |

For a row that swipes, start with native scrolling and `scroll-snap`. It already has the right physics, and it works without a script.
