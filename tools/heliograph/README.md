# Heliograph

The scene editor and renderer for [Adventure](../../docs/shrouded-world/experiences/adventure/development/technical-approach.md#heliograph).

- **[Native Windows preview](native/README.md).** Fly around Roughness & metal in Direct3D 12 or render the bench to a PNG without a window.
- **Full Render Lab.** Run `pnpm heliograph` from the MGS Nexus root. Open [the Render Lab](http://localhost:5180/) in Chrome or Edge with WebGPU. The rest of this guide covers that version.

The regular Nexus `pnpm install` supplies the dependencies. Use `pnpm heliograph:materials` to regenerate the maps from their source artwork. The editor and its server run locally. Renders and shots stay in this folder.

For a [material comparison](src/world/textures/README.md#review-a-finish), run `pnpm heliograph:review machined-alloy natural-basalt`. Use `pnpm heliograph:review --survey` for one picture of each courtyard finish.

## Render lab

For a first comparison, choose **Wet stone & wear** and **Cinematic**. Turn off **Wet** and **Wear**, then **Pin reference**. Turn **Wear** back on. Drag the divider across the right sample or focus it and use the arrow keys. Turn **Wet** back on to see which cuts catch the light.

Turn on **Textures** under **Surfaces** for the [coastal materials](src/world/textures/README.md). Compare split basalt in **Wet stone & wear**, honed paving in **Water & reflections** and brushed alloy in **Dial close-up**. **Salt** adds mineral crust around the tide line. **Relief** controls the raised grain on the stone samples independently of their colour. The switch starts off.

The reference is a fresh 1280 × 720 preview of the named camera with the current switches and light mix. Cinematic uses 48 samples. The left side stays fixed through edits. The right side is live. The reference hides in Play, Map, Compare and other cameras, and clears when you reload. **Reset switches** restores the defaults and the studio panorama. It leaves the desk alone.

**The courtyard** has an object for each of the 16 [materials](src/world/textures/README.md), in four alcoves. Open it under **Objects**. In Play, click an alcove to walk up to it, then click an object to see it close. The side edges move between neighbours and the bottom edge steps back. **Relief** switches every normal map at once. The images load a moment after the lab opens, and renders wait for them. The objects are in `tools/heliograph/src/world/lab/pieces.ts`.

Choose a material from **Surfaces → Study** to open **Material close-up** on the left stand, where it lies flat. Choose **Original stone** to put the block back. With MCP, use `look` with `{"view":"study","state":{"study":"thread-door","relief":true}}` or use `show` to leave it on the stand.

| View                                        | What to compare                                                                                                                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gallery`                                   | Daylight through the open roof and the full mix. Use the left and right edges in Play to tour every camera. The bottom edge returns here.                                        |
| `finish`                                    | Two rows of identical spheres, dielectric above and metal below. Roughness increases from 0.06 to 0.82. Solo Key and toggle Brushed to stretch the reflections on the metal row. |
| `stone`                                     | Use Relief for surface grain, Flutes for physical displacement, Wear for chipped edges, Salt for deposits and polish, and Wet for the film.                                      |
| `study`                                     | Fitted PBR sample. Toggle Relief for mapped normals, AO for small cavities in Textured, or solo Rake for reflections in Cinematic.                                               |
| `machine`, `dial`                           | Square, 4 mm and 24 mm edges under a strip light. Normals adds a milled normal map. Decals replaces the raised scale marks with projected ink.                                   |
| `bounce`                                    | Contact, 25 mm and 120 mm gaps. Solo Box and switch Colour to see the walls tint the white surfaces. Test AO in Textured.                                                        |
| `rim`                                       | Toggle Slats and solo Rim. Scatter changes the three fins to a scattering mineral. Glass changes the sphere to a refractive solid.                                               |
| `caustics`                                  | Solo Beam. Compare the shadow on the white receiver with Glass off and on. Allow time for the refracted paths to accumulate.                                                     |
| `film`                                      | White and red lights in two-stop steps, dark gaps and seven grey cards. Compare the original film with the ACES fit, then increase Bloom and Glare independently.                |
| `shore`, `scatter`                          | Wet steps, ripples, a perforated source, a beacon and repeatable debris. Solo Signal for reflections.                                                                            |
| `court`                                     | Compare the courtyard materials by daylight and lamps. The basalt outcrop uses Natural basalt.                                                                                   |
| `home`, `transit`, `street`, `wild`         | One alcove each. Solo Key or Rake to see what the overhead and the side lamp give. In `street`, solo Beam for the screen's shadow.                                               |
| `mended-weave` and the other material names | Each object up close. In Cinematic, `rain-trails` bends the towers behind its glass. The `brushed-alloy` view shows Machined alloy on the dial.                                  |
| `distance`, `focus`                         | Fins at 12, 24, 48 and 96 m along the gallery axis. Toggle sea Fog and local Mist independently. Focus opens a seven-blade aperture. Far shifts focus to 94 m.                   |

**HDRI** replaces the procedural sky with a linear studio panorama. The right panel accepts local Radiance RGBE panoramas in Y/X scanline order, up to 16 megapixels and subject to the GPU texture limit. A loaded panorama stays in memory until reset or reload. Rotation is in degrees. The sky layer carries its reflections and bounced light.

**Cinematic** traces smooth dielectric boundaries and random walks inside closed, non-overlapping solids. Absorption and scattering are per metre. Caustics come from camera paths through the glass and can be noisy under small lights. The film options use a fitted ACES transform, a soft halo and a four-point glare approximation. Bloom, Glare and ACES reuse the same raw light. Changing aperture or focus retraces the picture. Object picking and click areas always use the pinhole camera.

Lab renders use the current switch settings and the saved desk. Picture names include a short key for the switches. The picture index records the state, optical settings and source EXR. Saved shots record the light mix and a fingerprint of any HDR panorama. Pictures, click areas, EXRs and their indexes go in `renders/lab/`. Snapshots go in `shots/lab/`. **Keep these lights** writes `tools/heliograph/src/world/lab-lights.json`.

Agents open the lab automatically. For example, `look({ view: "stone", mode: "cinematic", state: { wet: false, wear: false } })` leaves the editor alone. Use `show` with the same arguments to set up the editor for rendering. The lab's cameras and materials live in `tools/heliograph/src/world/lab/index.ts` and the fixtures in `tools/heliograph/src/world/lab/fixtures.ts`.

## What's where

| Folder                         | What it holds                                                                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `tools/heliograph/src/world/`  | The Render Lab's views, links, materials and sky are in `lab/index.ts`. The light desk is in `lab-lights.json`.                            |
| `tools/heliograph/src/engine/` | Shapes, the ray tree, and the renderers (`.wgsl` files run on the graphics card)                                                           |
| `tools/heliograph/src/tool/`   | The window you look at                                                                                                                     |
| `tools/heliograph/server/`     | Saving pictures, and the MCP server for agents                                                                                             |
| `renders/`                     | Finished pictures, with a `.areas.png` for each that says what can be clicked, and the raw light they were made from as `.exr`. Not in git |
| `shots/`                       | Pictures you saved while flying around, each with its exact camera. Not in git                                                             |

| Shader          | What it does                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| `scene.wgsl`    | The world's data, materials, sky and fog, shared by every mode                                               |
| `shoot.wgsl`    | Finds what a ray hits. A native renderer with ray tracing hardware would replace this file and keep the rest |
| `trace.wgsl`    | The camera, and which object each pixel shows                                                                |
| `light.wgsl`    | Cinematic                                                                                                    |
| `classic.wgsl`  | 1997                                                                                                         |
| `live.wgsl`     | Fullbright and Textured                                                                                      |
| `raster.wgsl`   | Wireframe and Grey box                                                                                       |
| `negative.wgsl` | Takes the grain out of traced light                                                                          |
| `show.wgsl`     | The light desk, the film curve, 256 colours and the five greys                                               |

## The six ways to see it

1. **Wireframe** shows the edges.
2. **Grey box** shows plain shapes with a 1 m grid.
3. **Fullbright** shows the colours without any light.
4. **Textured** has quick lighting with optional short-range ambient occlusion.
5. **1997** is a ray tracer with the limits of its time: hard shadows, perfect mirrors, a flat fill light and no bounced light. It can also show 392 lines and 256 colours.
6. **Cinematic** follows light as it bounces, through fog. The default film keeps the colour of bright lamps.

Tab swaps the last two, and Compare puts them side by side.

In those two, hold the camera still and the picture keeps getting cleaner. It uses the same renderer as the finished picture, which has twice the width and height to smooth its edges. You can keep flying around and editing while pictures render.

## Stone

Shapes are formulas, in `tools/heliograph/src/engine/solid.ts`. A formula says how far any point is from the surface, so pieces can be joined, cut and weathered without repairing anything afterwards. `carve` turns one into triangles.

|                         |                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Parts                   | `box` `ball` `post` `slab` `wall` `sweep` `tube` `lathe` `pie` `sides` `ground` `arch` `stairs`                                            |
| Putting them together   | `join` `melt` `cut` `both` `thicker` `move` `spin` `ring`                                                                                  |
| Turning them into stone | `columns` for folded basalt, `stones` for masonry and paving, `layers` for slate, `flakes` for tool marks, `boulder`, and `weathered` last |

```ts
const wall = cut(box([8, 1, 5]), arch(2, 2.2, -1, 1, [0, 0, -2.5]));
carve(weathered(stones(wall, { across: [1, 0, 0], up: [0, 0, 1], width: 0.9, height: 0.4 })), {
  from: [-4.1, -0.7, -2.6],
  to: [4.1, 0.7, 2.6],
  cell: 0.03,
  plain: wall,
});
```

Shapes are made in the background, on several processor cores, and the old world stays on screen until they're ready. While you work, stone is as fine as its `cell`. Finished Cinematic pictures carve it again for their own camera, down to about the size of a pixel, and leave what that camera can't see coarse. That takes 5 to 15 seconds a view. `look` with `fine: true` does the same.

Each corner also carries the shade of its own stone, how deep in a hollow it sits, and how worn its edge is. Materials use those, so joints go dark and edges go pale without painting anything.

## Images on shapes

A `pbr` material lays an image on an object in one of three ways.

|                      |                                                                                                                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The mesh has `paper` | Every corner has its own place on the image, in metres. `skin` in `tools/heliograph/src/engine/shape.ts` makes surfaces like this: cloth, webbing, anything turned on a lathe. Cutouts follow it too |
| `wrap: true`         | The image comes from the front, the side and above, and blends where they meet. For carved stone                                                                                                     |
| Neither              | The image is fitted to the front and back of a flat panel                                                                                                                                            |

`size` is how many metres the whole image covers. Past its edges the image runs backwards, so it repeats without a seam. Every image in a scene shares one texture, up to 8192 pixels each way.

## Lamps

An object lights its surroundings when its material has a `glow`. Nothing else is needed, and `power: 0` on the object switches it off without changing it. A `Lamp` is a plain glowing ball, for things like a beacon.

## The light desk

A traced picture keeps the sky and each group of lamps apart, as raw light. The desk has a slider and a colour for each, and mixes them on the spot, so changing the lights never needs a new trace. A group is the part of a lamp's id before the dot, unless it sets `light`. There's room for the sky and seven groups.

Sliders work for every view, or for one. **Keep these lights** saves them in `tools/heliograph/src/world/lab-lights.json`. Click a name to see that light alone.

`lights(state)` in the world switches groups by what the player has done. Two states that differ only there share one trace.

Finished pictures keep their raw light as OpenEXR, which Blender and film tools can open. After a change to the desk, exposure or film curve, rendering only develops it again. That takes a second or two a view. Deleting the `.exr` files is safe and only costs a new trace.

## How the grain goes

Each light is cleaned on its own. A pixel borrows from neighbours that show the same surface, and only as far as its own noise allows. Then whatever differs by more than noise can explain is put back, so more samples always bring the picture closer to the truth. `look` with `raw: true` shows it uncleaned.

## The agent's tools

`node tools/heliograph/server/mcp.ts` is an MCP server. It starts the tool if it isn't running, and opens a hidden Chrome if no page is open.

| Tool      | What it does                                                                |
| --------- | --------------------------------------------------------------------------- |
| `status`  | Where the user is looking, errors, dead ends and render progress            |
| `world`   | Every view, link, object, lamp and material                                 |
| `look`    | A picture from any view or camera, in any mode, or of one object on its own |
| `lights`  | Every lamp group's light on its own and together, and changes to the desk   |
| `probe`   | What is at one spot of a picture, and where its light comes from            |
| `measure` | The light in a picture as numbers, and a check that the lighting is right   |
| `sheet`   | Every view in one picture                                                   |
| `render`  | The finished pictures that are out of date                                  |
| `remake`  | Makes every shape again                                                     |
| `show`    | Moves the user's own screen                                                 |
