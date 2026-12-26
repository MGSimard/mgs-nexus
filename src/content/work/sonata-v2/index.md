---
title: Sonata V2
overview: An elegant piano you play in your browser.
abilities: [Design, Frontend]
wip: false
link: https://sonata.mgsimard.dev/
source: https://github.com/MGSimard/sonata-v2/
thumbnail: ./thumbnail.webp
gallery:
  - ./sonata-v2_1.webp
  - ./sonata-v2_2.webp
  - ./sonata-v2_3.webp
  - ./sonata-v2_4.webp
  - ./sonata-v2_5.webp
  - ./sonata-v2_6.webp
  - ./sonata-v2_7.webp
  - ./sonata-v2_8.webp
  - ./sonata-v2_9.webp
---

A 3D rebuild of the original [Sonata](/work/sonata), a virtual piano played from your computer keyboard. It covers all 88 keys and supports transposition, sustain, volume control and different piano sounds, along with an on-screen piano for mouse & touch. Keys are mapped by physical position, so it works the same regardless of your keyboard layout.

You can choose between different scenes to play in, like a giant sakura tree over still water inspired by _Your Lie in April_, or a woodblock print that gets its colors from the notes you play. Playing for long enough also triggers a larger event specific to that scene, like an aurora or a sunrise.

The mannequin at the piano was inspired by _Death Parade_, same as [Quindecim](/work/quindecim). I was initially going to settle for a looping animation, since I remember how jank other players looked in games with virtual pianos. Instead, it works out which hand & finger takes each note as you play.

There's also a sheet reader with a collection of my favorite songs written as the keys to press, some of which I transcribed myself.

Sonata V2 was originally built with Three.js, but the camera barely moves while you play and it was redrawing the entire frame every time regardless. I ended up replacing it with a custom WebGPU engine that skips most of that work. Firefox & browsers without WebGPU get a WebGL2 version. Rendering runs in a worker so it doesn't slow down input & audio. Tone.js is also gone since most of it went unused in the original, audio now uses the native Web Audio API. The user interface is built with Solid & UI SDK.

The piano model & sound libraries used are credited [in the repo](https://github.com/MGSimard/sonata-v2#licence).
