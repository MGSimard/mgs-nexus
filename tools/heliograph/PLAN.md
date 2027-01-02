# Heliograph plan

Our own engine and editor, for Adventure and whatever we make after it. Fly around, change anything while you fly, stop, and the view turns into a finished picture. Then build the game and put it on the website.

Follow [Next, in this order](#next-in-this-order). When a step is finished, move it to **Done** in the same change. Some additions [require research first](#research-before-implementation).

## Settled

- **Windows only, for one PC.** No web technology and no support for other systems or graphics cards.
- **Blood, C and HLSL on Direct3D 12.**
- **Helio is our own compiled language.** The whole game is written in it: places, materials, lights, cameras, puzzles and sound. Blood runs underneath.
- **One program, with or without a window.** An agent can do everything without opening it.
- **Everything reloads live.** The camera, the selection and the last good version survive every edit.
- **The website only gets the finished game.** It never needs to know how a wall was made.

## Targets

- 165 frames a second at 1440p in Wireframe, Grey box, Fullbright and Textured while flying
- In Cinematic, shorten the wait after stopping and keep the renderer stable through repeated saves
- A changed material shows on the next frame
- Shapes rebuild in the background and never stop flight
- An edit rebuilds only what it touched

## Done

- The Windows app, with flight and shaders that reload on save
- The test scene, all six views, hardware ray tracing, the denoiser, the light desk and finished pictures
- The web version is deleted
- The [test scene](lab/lab.helio) is written in Helio. Blood supplies its mesh builders and stone carving
- Helio files and textures reload in the background. Flight and selection carry over, and an F5 picture keeps the scene it started with. A bad edit leaves the last good scene on screen and shows the error in the window.
- [Edit in the window](README.md#edit-a-scene). Add boxes and lights, move, turn, copy or delete individual objects, change materials and light power, and undo. Saving keeps the original Helio statements and comments.
- The [benchmark](README.md#benchmark) times flight and stationary rendering separately. Textured and Fullbright draw triangles in flight and trace rays after stopping.
- Reloads reuse unchanged GPU buffers, textures and ray-tracing trees. A queued picture keeps its own scene until it finishes.
- The [native MCP server](README.md#projects-and-agents) opens, inspects, edits, builds and renders Helio projects. An agent added an object and checked it from the front, right and top without opening the editor.
- [Shape formulas](README.md#shape-formulas) for walls, arched openings and stairs. Widening the [arch](lab/arch.helio) from 3 m to 4 m during Textured flight rebuilt only the wall mesh. Blood still repacks the scene.
- [Boolean modelling](README.md#boolean-modelling) combines solids and bounded fields, with transforms, repetition, blending, shells and offsets. The [arcade](lab/booleans.helio) uses repeated cutters and a bronze lattice.
- [Exact straight-through cuts](README.md#exact-and-sampled-shapes) and finer sampling along thin edges. Agents hear about shapes that came out coarser than asked. Textured flight through the arcade averaged 1.36 ms a frame offscreen, 2.14 ms at worst.

## Next, in this order

### 4. Make it fast (deferred)

On the RX 6600 XT, one Textured frame out of 2,475 took 23.20 ms in the gallery, including 23.01 ms on the GPU. All other frames in the four editing views stayed under 6.06 ms offscreen. The stall did not repeat on three more flights. Measure presentation in the window with F9. In Cinematic, compare time to 16 samples after stopping and time to a finished PNG.

Blood still packs the whole scene on save. [Measure the cost of packing and uploading separately](../../docs/shrouded-world/experiences/adventure/development/heliograph-research.md#editing-while-flying) and record when the change first appears on screen.

**Done when** the four editing views sustain 165 frames a second on the route, material changes appear on the next frame and rebuilding a shape leaves flight uninterrupted.

### 7. Play the game in it

Add interactions, puzzles and what leads where. Play a chapter in the window before spending time on finished pictures. Heliograph warns when a choice [leaves the player stuck](../../docs/shrouded-world/experiences/adventure/development/helio-research.md#how-many-pictures).

**Done when** the [unfinished crossing](../../docs/shrouded-world/experiences/adventure/gameplay/puzzles-and-interactions.md#example--an-unfinished-crossing) plays from start to end with stand-in objects.

### 8. Add sound

Use [Blood Sound](https://github.com/anomalyco/blood-sound) for effects, ambience and music, all written in Helio. Blood Sound can't play through Windows yet, so we write that part. After the [spatial audio research](#research-before-implementation), place sounds in the world and hear them while flying.

**Done when** you can fly from one place to another and hear the sound change.

### 9. Build for the website

`build` renders every picture the game needs and skips the ones an edit didn't touch. A puzzle change renders nothing unless it opens a new view. Use the [render layer research](#research-before-implementation) to decide how to save each group of lights separately so the light desk never needs a new render. The website gets AVIF pictures, click maps, sound and the game's logic.

Start with plain images on the website. Use WebGPU only where an effect needs it.

**Done when** the crossing plays on the website.

Then we make Adventure.

## Research before implementation

Each proposal below requires its own research before we build it. Only MGSimard starts that research by invoking [`animus-research`](../../.agents/skills/animus-research/SKILL.md) for the topic. Wait for the findings and MGSimard's go-ahead before implementing that proposal. Other work in the plan can continue.

| Proposal                                  | Required research                                                                                                                                                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decals and inscriptions                   | How can Helio place and layer markings on any surface, show them during flight and change them with the puzzle? Use the bay signs and the register's arrival punch in the unfinished crossing.                   |
| Material blending and weathering          | How can height, slope and exposure guide where salt collects, water pools and edges wear? How can the pattern cross joints between objects without visibly repeating?                                            |
| Light portals and adaptive sampling       | In a chamber lit through a narrow opening, how much sooner can each technique produce a clean Cinematic picture? Compare them separately and together, keeping fine inscriptions legible.                        |
| Water, shorelines and atmosphere          | How can waves expose a seam at the waterline while foam, wet stone, reflections and mist stay consistent across fixed cameras? Which parts need to move during play?                                             |
| Procedural architecture and splines       | How should Helio describe a curving passage, a channel or a row of arches so that changing the path preserves spacing, joins and individual edits?                                                               |
| Spatial audio                             | How should Blood Sound handle direction, distance, obstruction and reverb as the listener moves from an enclosed station onto the crossing? What should the website play when the camera changes?                |
| Independent render layers and compositing | Which lights, moving parts and weather effects can we render separately and recombine without losing shadows, reflections or bounced light? Compare the observatory's most different settings with full renders. |
| Geometry and lighting at larger scales    | As a scene grows to a district, where do flight and Cinematic spend time and memory on the RX 6600 XT? When would instancing, culling, levels of detail or better sampling of many lights help most?             |

## Later, if we feel like it

- Vulkan, compared with Direct3D 12 on the same benchmark route
- The engine itself written in Helio, without Blood
