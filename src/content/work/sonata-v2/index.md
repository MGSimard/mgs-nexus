---
title: Sonata V2
overview: An elegant piano you play in your browser, set inside a 3D scene.
abilities: [Design, Frontend]
wip: false
link: https://sonata.mgsimard.dev/
source: https://github.com/MGSimard/sonata-v2/
thumbnail: ./thumbnail.webp
gallery:
  - ./sonata-v2_1.webp
  - ./sonata-v2_2.webp
---

Sonata V2 rebuilds [Sonata](/work/sonata) from the ground up. All 88 keys are played from the computer keyboard by physical position, with Shift for sharps, CTRL for the notes beyond either end, Transpose, a sustain pedal and an on-screen piano for mouse and touch. Every key pressed is mirrored by a 3D grand piano and a seated mannequin, and leaves a holographic Stem whose length shows how long the key was held.

Note response comes first. Input and audio scheduling stay on the main thread, samples are decoded before play and scheduled with native Web Audio behind an AudioWorklet limiter, and the scene is drawn with Three.js and WebGL2 in an OffscreenCanvas worker. The interface is built with Solid and ui-sdk, with a sheet reader for following songs written as keys to press.
