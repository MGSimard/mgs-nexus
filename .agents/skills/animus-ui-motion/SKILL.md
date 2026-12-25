---
name: animus-ui-motion
description: Decide what moves, how, how fast and in what order. Use when adding or fixing an animation or a transition, or when something feels slow, stiff or too busy.
---

# UI motion

`DESIGN.md` sets the speeds and curves, and it wins over anything here. The mistakes that keep coming back are in [craft.md](../animus-ui-polish/craft.md), under Motion.

## Should it move?

Motion answers a question: where did this come from, did my press work, what just changed? If it answers none, keep it still. The more often something is used, the less it should move, and anything done from the keyboard happens at once.

## One thing moving

- It starts where it was caused. A menu grows out of its button.
- It arrives fast and settles (`ease-out`). Something that was already on screen speeds up and slows down (`ease-in-out`). Only things that never stop keep one speed.
- It appears near its full size, from about `0.95`, because nothing real grows out of a dot.
- It leaves the way it came, faster and with less show.
- It can turn around halfway. Use a transition for anything that opens and closes, because a keyframe animation starts over. Something that follows a finger needs a spring, which keeps the finger's speed.
- It moves with `transform` and `opacity`. Animating a size or a position moves the neighbours on every frame.
- If it flickers on hover, it's moving out from under the pointer. Keep the part that's hovered still and move something inside it.

## Several things moving

- Pick the one that leads. The others move less, only fade, or stay still. If two of them want to lead, the layout has the problem.
- Move them together unless the order means something. Make one wait only when they'd run into each other.
- A panel and what's in it arrive as one.
- In a staggered group the gaps shrink as it goes, and the last one lands within about 300ms however long the list is. Equal gaps look mechanical. On the way out, everything goes at once.
- Something that leaves gives up its space right away, so the rest close in while it fades.
- Back moves the opposite way from forward.
- Everything can be pressed as soon as it can be seen.

When you hand it over, tell the user which moment to watch.
