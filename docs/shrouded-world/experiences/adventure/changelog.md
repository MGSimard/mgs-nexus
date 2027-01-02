# Adventure changelog

What changed in [the game](README.md) and why, newest first. Keep earlier entries intact when an idea changes again. Decisions about the world go in the [world changelog](../../changelog.md), which also holds the game’s history before December 30, 2026.

## 2027-01-02

### Play the sounds inside Heliograph

MGSimard didn't want a separate program for sound. The twelve sounds now live in [Heliograph](../../../../tools/heliograph/README.md#sounds), in a **Sounds** section of its panel with **Clean**, **1993**, **Stop** and a loop switch. Both versions sound the same as in the offline player, which is gone.

Blood makes them when the section first opens, so there are no audio files. Giving sounds to objects and places comes later.

### Put marks in the main Heliograph scene

MGSimard approved marks and asked for them in the engine itself, so the separate example scene is gone. The spill now runs over the stone steps in the [courtyard](../../../../tools/heliograph/lab/courtyard.helio). Its outline and ink are in the shared scene files, so **Add mark** offers the splash anywhere in that scene.

### Keep Clean and 1993

MGSimard chose **1993** for its distinct sound and kept **Clean** as the master. The 1997 treatment sounded too close to Clean to earn a separate version, so it was removed from the [sound library](../../../../tools/heliograph/README.md#sounds) and its offline player.

### Take the hiss out of moving stone

The clean stone lever had a rush of noise through the pull. The [sound generator](../../../../tools/heliograph/src/sound/actions.blood) gave the grit its own volume and played it over the stone it was already making vibrate. The lever and sliding slab now use the grains to drive that vibration, with more grains as the stone moves faster. The pivot on stone also lost its extra layer of hiss.

### Project one mark across several surfaces

Heliograph's [marks](../../../../tools/heliograph/README.md#marks) let a single spill reach the desk, chair and floor in the example scene. Depth controls how far it reaches. Furniture shelters the floor unless you turn on **Through**. Move the chair in the editor and its part of the stain goes with it.

The same tool places pictures and inscriptions, wraps a band around a column and follows a curved face. The register card uses real holes. Changing `arrived` in the scene adds or removes the last punch.

### Compare three versions of Adventure's sounds

The [sound library](../../../../tools/heliograph/README.md#sounds) makes twelve sounds in Blood, including a metal lever, a sliding slab, steps on two surfaces, cave drips and an original piece of music. MGSimard wants all audio made from scratch, so even the rooms' echoes are calculated.

An offline player switches between the clean take and two proposals for a 1990s sound without restarting playback. This lets us hear how much detail each treatment keeps in a short impact, a long echo or a continuous background.

### Cut openings exactly in Heliograph

A wall with arches and round windows used to be sampled on a grid like any other Boolean. [Cuts that go straight through](../../../../tools/heliograph/README.md#exact-and-sampled-shapes) are now solved on the flat outline, which also replaces the separate builder for a single arch. The wall of the [arcade](../../../../tools/heliograph/lab/booleans.helio) went from 158,060 triangles to 2,196.

The bronze lantern had torn edges. Where the lattice meets the ball at a shallow angle, the metal was thinner than the grid and got cut off in steps of up to 18 mm. The grid is now finer along those edges, and the largest gap measured is 2 mm. The lantern went from 205,832 triangles to 578,794.

Asking for finer detail could quietly do nothing. A lantern with 5 mm detail came out at 13.7 mm to fit memory. There is now room for twice as many cells, and an agent that builds or edits a scene is told which shapes came out coarser than asked.

### Keep round openings smooth in Heliograph

The [arcade](../../../../tools/heliograph/lab/booleans.helio) had flat spots and spikes around its windows because the whole wall set the sampling size. Each cylindrical cutter now carries its radius through rotation and repetition. The mesher fits the rim to both surfaces and uses fewer triangles on the flat wall away from cuts.

Where two surfaces pass through the same grid cell, the mesher follows each path separately. This cleared 487 edges shared by more than two triangles in the bronze lantern. Stair risers and arch jambs now meet the adjoining triangles at matching vertices.

### Research before adding to Heliograph

The [Heliograph plan](../../../../tools/heliograph/PLAN.md#research-before-implementation) gives eight proposed additions a research question each. MGSimard starts each one with `animus-research` and decides what to build from the findings, so the rest of the plan can move ahead independently.

### Combine solids in Helio

[Shape formulas](../../../../tools/heliograph/README.md#boolean-modelling) can join, subtract and intersect solids, blend their edges, hollow them out and move or repeat the operands. A bounded mathematical field can take part in the same formula. The [arcade](../../../../tools/heliograph/lab/booleans.helio) shares one spacing across three arches and their round windows. Its lanterns share a mesh computed from a field. Simple shapes and the original single arch keep their direct mesh builders.

### Shape a doorway in Helio

The [arch scene](../../../../tools/heliograph/lab/arch.helio) cuts an opening through a wall and sets the width, run, rise and step count of the stairs in front. LLVM can compile the arch and stair profiles while the editor runs. The packer saves each mesh by its shape and dimensions so widening the opening leaves the stairs and other unchanged meshes available for reuse.

### Lock the mouse while looking around in Heliograph

Dragging to look used to let the pointer leave the window and stop at the edge of the screen. It now hides during the drag, so you can keep turning, and comes back where you pressed when you let go.

### Save scene edits on Windows

Heliograph now closes its read handle before replacing the scene file. Keeping it open could block a valid save. The same fix covers the editor and MCP.

### Heliograph accepts agent edits

The [MCP server](../../../../tools/heliograph/README.md#projects-and-agents) runs inside Heliograph. An agent can inspect a project, compile an edit before saving it and render any of the six views from a named camera or a side of an object. The editor can reload the change while the person using it keeps flying. The command line also opens, builds and renders a named Helio project.

### Incremental scene uploads in Heliograph

Changing a colour used to upload the textures and rebuild every ray-tracing tree. The editor now shares unchanged GPU resources between scene versions. Moving an object keeps its mesh tree, and reshaping it rebuilds that mesh and the tree over the objects. An F5 render can finish with the version it started with.

## 2027-01-01

### Flight and stationary rendering in Heliograph

[F9](../../../../tools/heliograph/README.md#benchmark) times flight, then stops in the gallery and measures how long Cinematic takes to refine the view and save a picture. Textured and Fullbright use simpler meshes and smaller textures while moving. When the camera stops, ray tracing takes over.

Cinematic now shows a first draft after one sample. F5 combines the saved light settings while tracing so the whole picture fits on the card without retracing overlapping strips.

### Edit a room in Heliograph

The [side panel](../../../../tools/heliograph/README.md#edit-a-scene) can add boxes and lights, change a selected object's position, rotation and material, resize boxes, copy or delete an object and undo edits. Helio now accepts an `edit` block so moving one tile leaves its neighbours, the repeat that made them and the author's comments intact.

### Reload the scene while flying

Saving a Helio file or texture now updates [Heliograph](../../../../tools/heliograph/README.md) without losing the view or selection. A broken edit leaves the last good scene in place so you can keep flying while you fix it. Pictures already queued with F5 finish with the scene they started with.

### Wrote the test scene in Helio

Heliograph's [test scene](../../../../tools/heliograph/lab/lab.helio) moved out of Blood and into Helio files: objects, materials, textures, lights, the sky and cameras. Changing any of it used to mean changing the engine and building it again. Now you edit the file and open Heliograph. Live reload is the next step of the [plan](../../../../tools/heliograph/PLAN.md).

The switches that swapped parts of the scene, such as **Wet** and **Salt**, are gone, and so is the list of materials for the stand. They existed because the scene couldn't be edited. Every material they showed is still in the [materials file](../../../../tools/heliograph/lab/materials.helio). The switches for clouds, fog, mist, the panorama and occlusion stay.

The scene looks the same, except that about twenty stones got a new name and show another patch of the same pattern.

### Wrote the plan for Heliograph

The [plan](../../../../tools/heliograph/PLAN.md) lists what's decided, the targets and nine steps in order. Most of it was agreed in a conversation and never written down, so the guide still treated Helio as an open question. Helio is settled as our own compiled language for the whole game, and the comparison with other formats is gone from its [study](development/helio-research.md).

### Deleted the browser version of Heliograph

[Heliograph](../../../../tools/heliograph/README.md) is only a Windows program now, in Blood, C and HLSL. The TypeScript, the web page and the packages they needed are gone, and the Windows version moved out of its own subfolder into `tools/heliograph`. Two versions meant making every change twice, and the Windows one still needed Node to build its scene and carve stone for a finished picture.

Blood now makes the scene, its shapes, the carved stone and the images, and a build takes about three seconds. The result is the same scene with the same cameras. The light desk saves to a plain text file.

The map, the side-by-side comparison, the raw light as EXR, the agent's tools, the texture baker and the shape tools no scene used went with the browser version. They're in git history at `dba6ec2`.

The guide and the [two](development/heliograph-research.md) [studies](development/helio-research.md) are much shorter. They described code that explains itself and a version that's gone, which hid the questions that are still open.

### Gave native Heliograph the rest of the Render Lab

The [Windows build](../../../../tools/heliograph/README.md) only had two of the Lab's six views, and changing a light or a switch meant going back to the browser. It now has all six views and a side panel with the light desk, lens and film, every switch and the full list of cameras. Bloom, glare, depth of field, the pinned reference, Play and the five greys came along too. Finished Cinematic pictures carve the stone again for their own camera, as the Lab does.

Glass was an opaque mineral until you found its switch, because the Lab started that way for comparisons. Clear glass, the translucent fins, ambient occlusion and the scanned stone now start on, here and in the browser. The switches are there to take something away and see what it adds.

### Brought the Render Lab's lighting to native Heliograph

The [Windows build](../../../../tools/heliograph/README.md) now traces the Lab's Cinematic and Textured views on the card's ray tracing hardware. That brings bounced light, soft shadows, reflections of the scene, glass, lens blur, the denoiser and the film curve. The rasterized preview it replaces had no shadows or bounced light and its surfaces only reflected the sky, so a view there couldn't tell us how a finished picture would look. Tab switches between the two views.

A rough picture follows the camera during flight, and the full one takes over at rest. F5 now renders a finished picture with 48 samples at twice the size while you keep flying. At first that picture didn't fit in the card's memory next to the other programs on the desktop, and cleaning it took about six seconds. It's now traced in three bands, and a headless render takes about seven seconds from start to finish instead of thirteen.

### Opened native Heliograph in the original Render Lab

The [Windows build](../../../../tools/heliograph/README.md) now loads the gallery, coast and courtyard from the original scene builder. Both versions start at the same camera. This replaces the separate sphere scene and its material comparison controls so the two versions share the same development scene. The arrow keys follow the camera tour and F5 saves the current view.

### Added two named cameras and a live material edit

The [native bench](../../../../tools/heliograph/README.md) can now queue a front view, switch the centre metal sphere's finish and queue both the front view and a close-up. F9 runs the sequence during flight. The filenames identify the revision each shot used, and the title records the longest gap between preview frames. This gives us a way to spot a mixed revision or a pause while saving. Both cameras are also available without a window.

### Compared Helio and Heliograph against the tools already in Blood

The [renderer study](development/heliograph-research.md) now follows a still across a live edit, including when the GPU can release the old scene. It also works out the extra pixels needed at a tile boundary. The [Helio study](development/helio-research.md) compares the crossing with the observatory to find where a table of every state becomes costly. It identifies how a light desk edit could change the click map on a saved picture.

### Studied live editing and the Helio language

The [renderer study](development/heliograph-research.md) traces where the preview can pause during an edit and estimates how much memory the Render Lab's lighting layers would need on the RX 6600 XT. The [language study](development/helio-research.md) uses the bench and the unfinished crossing to compare authoring formats and show when several game states can share a picture. Both propose experiments before choosing the architecture.

### Pinned native Heliograph to Blood 0.0.30

The [native package](../../../../tools/heliograph/package.blood) now pins Blood 0.0.30 so builds use the same compiler as we explore the engine and Helio language.

### Built the native Heliograph preview

The Windows release built with Blood 0.0.28. The pixel shader compiler warned that the softbox reflection could be uninitialized. The [shader](https://github.com/MGSimard/mgs-nexus/blob/dba6ec2/tools/heliograph/native/preview.hlsl) now starts that contribution at zero and calculates it only when the ray can reach the light. Both shader stages compiled without warnings.

### Started the native Windows version of Heliograph

Chose Direct3D 12 for the first native renderer so the editor can drive the Radeon RX 6600 XT directly. A timed flight through a representative level would give us a way to compare Vulkan later if we want it. This leaves the choice of how Nexus plays the exported game open.

The [native preview](../../../../tools/heliograph/README.md) starts with Roughness & metal. Its ten samples, shelf and camera give us a familiar subject for both free flight and a headless render. The full Render Lab stays available for the other studies.

### Compared material finishes on the objects that use them

The Render Lab now pairs procedural alternatives with a source study. The review command photographs each pair with relief off and on, under a stronger side light, at an angle and on the same courtyard object. A survey captures the full courtyard collection one object at a time.

The outcrop now has seven broken polygonal columns with staggered joints. Machined alloy adds fine grooves to the dial so the machining follows the highlight around its face. The original brushed finish remains on the stand for comparison.

### Refined the outcrop against coastal basalt photographs

The first natural finish looked smooth under the side light and its cracks formed loops. The revised finish brings out the grain and carries tapering fractures across the broken columns at different heights.

### Gave the basalt outcrop its own finish

Natural basalt replaces the directional splits on the courtyard outcrop with irregular fractures, pits and patches of weathering. It sits beside the other basalt samples on the study stand for comparison. The architectural stone stays as it was.

### Added two basalt experiments to the Render Lab

The study stand can compare the original split basalt with a hybrid that adds procedural detail and a version made entirely from code. Both use the same cuts so the artwork’s contribution is easier to judge. The courtyard still uses the original stone.

### Made the Render Lab the only scene in Heliograph

Removed the dock and the scene switcher so the editor and its tools open directly in the room used to develop materials and lighting. The lab keeps its saved cameras, lights and pictures.

### Brought Heliograph into MGS Nexus

[Heliograph](../../../../tools/heliograph/README.md) now lives alongside Adventure so the scene editor, dock and material studies can be developed with the game. It uses the repository's dependencies and starts with `pnpm heliograph`.

### Kept one version of each outline

The first drafts, the second drafts and the audit that compared them left the docs, because the eight revisions replaced them. The questions about the first drafts went too. All of them can still be read [as they were](https://github.com/MGSimard/mgs-nexus/tree/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure). Each revision moved into its proposition's folder. The audit's test for an outline is now part of [how we judge a decision](propositions/README.md#how-we-judge-a-decision).

### Planned the environments around Heliograph

MGSimard is making an engine for pre-rendered click adventures, because Blender isn't made for that work. The [technical approach](development/technical-approach.md#heliograph) no longer plans for Blender or for generated backgrounds. Its steps for making a level now go from storyboard and mood images to a whole map built with AI, a playthrough with fixed cameras and then the final renders. The engine gets its own repository, and how the game will import from it is open.

## 2026-12-31

### Collected the observatory studies and continued The Lunar Picture

The [observatory guide](observatory.md) keeps the scientific instrument and its donation to academia usable across stories. Six concept sheets distinguish the mountain and hall from tentative interactions. A separate [island draft](propositions/4-the-interrupted-run/the-lunar-picture-island.md) ties the ascent to the interrupted performance and brings the child's name back in the ending. The eight comparison drafts remain intact.

### Placed the isolated view of the observatory at the dock

The [approach studies](world-in-play.md#approaching-the-observatory) let the player recognize the mountain before they discover it stands offshore. The dock gives them a clear view just before the crossing. Four images record the intended mood while the route and scale remain open.

### Revised all eight outlines

The [comparison page](propositions/README.md#the-four-slots) pairs the revisions by premise. The original drafts stay available so the line references in the [audit](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/outline-audit.md) still work. The revisions focus on why people acted, what players can discover for themselves and what their last action changes.

### Clarified how far the reviewers read

The [outline audit](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/outline-audit.md) now distinguishes the first passage that confused a reviewer from the end of their reading. Both reviewers of each draft read through its ending.

### Reviewed both sets of outlines

The [outline audit](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/outline-audit.md) compares two independent readings of each draft with the player research. It separates confusing language from missing story logic and evidence the player never gets. All eight drafts remain as written.

### A second set of outlines

The first writers could read competing premises. For this pass each writer received one premise, the common game brief and access to world guides only. The new drafts sit separately from the first set.

- [The City Beneath](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/propositions/second-pass/1-the-city-beneath.md)
- [The Pilgrimage](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/propositions/second-pass/2-the-pilgrimage.md)
- [The World That Answered](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/propositions/second-pass/3-the-world-that-answered.md)
- [The Interrupted Run](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/propositions/second-pass/4-the-interrupted-run.md)

### Outlined all four stories

Added [one proposed outline per premise](https://github.com/MGSimard/mgs-nexus/blob/3c2d8568c3d56ee25fb8206cc260849a8d23e06f/docs/shrouded-world/experiences/adventure/propositions/README.md#earlier-drafts) so the opening, discoveries, ending and weakest assumptions can be compared before choosing which stories to polish. The Interrupted Run keeps its earlier storyboard alongside the new candidate.

### Four competing premises

MGSimard chose [The City Beneath, The Pilgrimage and The World That Answered](propositions/README.md) for slots 1 through 3 and dropped The Inheritance. The Interrupted Run moved from slot 1 to slot 4 with its unfinished story and research intact so all four can be compared. Earlier entries referring to proposition 1 mean The Interrupted Run.

### Removed what the world has overtaken

The world changed a lot after the first story was written, and the user decided that the world wins wherever the two disagree. These were removed from the game's notes.

- **Whether the cooling will last.** The old story ran the experiment to find out, and left the fate of the machinery as a mystery. In the world, [the pumps stopped long ago and the clouds sustain themselves](../../world.md#3-the-intervention). The creators still run simulations, but [what they need to learn](propositions/4-the-interrupted-run/story-premise.md#why-the-simulation-exists) is open again.
- **The fading warning sign of overheating.** It gave a researcher a reason to restart the world. A climate that holds by itself gives no such warning. The reboot has no motive now.
- **The forecast of a coming disaster,** along with the dated shelters that hinted at it. That danger passed long before the player arrives.
- **The uprising.** People blamed their leaders for a plot and found the leaders were being steered too. It needs powerful rulers, and [the bay council](../../guides/society.md#the-bay-council) is elected and partly drawn by lot.
- **The evacuation fleet,** an example of why the creators would simulate ordinary lives. [The history](../../guides/civilization.md) now says how people answered the heat.
- **A hidden map explaining where the great installations stand.** They stand on the coasts because they [spray seawater](../../guides/wilderness.md#62--coastal-cooling-installation).
- **The freight car hanging over the gorge.** Cable cars are [ruled out](../../guides/creative-direction.md#visual-exclusions). The car now stops halfway across, and what carries it is open. The unfinished delivery stays.

### Collected what players think of this kind of game

Added [a reference on the genre](gameplay/what-players-think.md), drawn from 6,540 Steam reviews of 93 games. It records what hurts these games, what works, where players disagree and how strong the evidence is for each point. It decides nothing about Adventure. We wanted it before rebuilding the premise, so ideas can be checked against what many players say and not one loud review.

## 2026-12-30

### Dropped the company

No company built the world, so the game no longer assumes one. A story can still add one of its own. Removed the style names and “alien contamination” from the [brainstorm](brainstorm.md), and the question about what caused the contamination from [the world in play](world-in-play.md).

### Pointed the game's pages at its own guide

Links named “Adventure guide” in the brainstorm, propositions and discovery research led to the world's guide after the split. They now open [Adventure](README.md). Removed the Substrate summary from the [propositions](propositions/README.md) and a repeated line on sound from [the world in play](world-in-play.md), because the world's guides already cover both.

### Became one experience in the Shrouded World

The world now stands without the game, so the game can change or drop its premise without touching it. [Why the simulation exists](propositions/4-the-interrupted-run/story-premise.md#why-the-simulation-exists) moved into The Interrupted Run. [The world in play](world-in-play.md) collects what the shared guides said about abandonment, clues and the player.
