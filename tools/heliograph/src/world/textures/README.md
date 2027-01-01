# Adventure textures

The widths below are suggested mapping scales. The study numbers refer to the concept art in `mgs-nexus/docs/shrouded-world/art/`. The source PNGs are original interpretations of details from those studies.

## PBR material studies

Under **Surfaces → Study**, compare **Split basalt**, **Hybrid basalt** and **Procedural basalt**. Hybrid adds fractures, grain and mineral flecks to the original maps. Procedural generates the entire sample from code. Both use the same [fracture pattern](../lab/basalt.ts) and only appear on the stand. Try **Relief** off to isolate colour, then on with **Rake** solo in Cinematic to compare the cut edges.

**Natural basalt** is the courtyard outcrop’s finish. Its scattered pits, mineral flecks and weathered patches follow no tool direction. The coastal walls still use **Split basalt**.

**Machined alloy** adds fine directional grooves to **Brushed alloy** on the dial. The two share their colour and metal coverage. The lab changes the slopes and roughness in memory.

### Review a finish

1. Identify the object, its physical scale and the feature to judge. Compare with a photo of the same finish under comparable lighting. For the dial, follow the machining marks through the reflected strip light.
2. For new artwork, add the source PNG and its recipe in [materials.ts](../../../server/materials.ts), bake with `pnpm heliograph:materials` and give it an object, mapping size and view in [pieces.ts](../lab/pieces.ts). For a change to an existing recipe, capture the original before editing it.
3. For a procedural alternative, put its name and parent in [variants](studies.ts) and its generator in [recipes](../lab/textures.ts). The parent supplies the comparison object and aspect ratio. Match its map dimensions. Copy the channels you change before writing to them because the source is shared. The Study menu lists alternatives next to the source.
4. When a visual review is requested, run `pnpm heliograph:review machined-alloy` from the repo root, substituting the sample name. The command captures the parent and variant in sequence. Each run has its own folder under `tools/heliograph/renders/review/` with PNGs and camera metadata. Keep the same light desk settings across runs.
5. Compare **flat** and **front** to isolate relief. Check **rake** for noisy highlights, **angle** for scale and repeating patterns, and **object** for seams and the effect at viewing distance. The object shot temporarily applies the sample to its parent’s geometry. For a cutout, check the shadow too. For a film, check what shows through it.
6. Keep a variant in `courtyardFinish` only when the object benefits and the other views hold up. The comparison is visual. The command checks the camera framing and saves the evidence. It never changes the default finish.

### Baked maps

Choose **Objects** for the courtyard or **Surfaces → Study** for a flat sample. The left stand fits one sample to the frame at its original aspect ratio. **Relief** toggles the sample’s normals. **AO** includes small cavities in the ambient light in Textured. Cinematic traces the lighting and leaves the baked occlusion out. **Original stone** restores the control block.

Run `pnpm heliograph:materials` to bake the [material maps](pbr/materials.json) from the sources. The [recipes](../../../server/materials.ts) estimate properties from colour, local contrast and material-specific masks. The results are art-directed estimates. Surface height and finish cannot be measured from a single painting.

| File            | Interpretation                                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `basecolor.png` | sRGB. When `sourceColor` is true, use the original PNG above the `pbr` folder. Metal uses tinted reflectance. The other surfaces use diffuse colour. |
| `normal.png`    | Linear tangent space, positive green up. Derived from the slope of the height map at the stated width.                                               |
| `orm.png`       | Linear. Red stores local ambient visibility, green perceptual roughness and blue metallic coverage.                                                  |
| `height.png`    | Linear 16-bit relative height. Black to white spans the suggested `relief` in millimetres. Available for displacement outside the sample viewer.     |
| `opacity.png`   | Court screen and threshold drain. White keeps material. Camera, shadow and picking rays pass through coverage below 0.5.                             |
| `wetness.png`   | Rain coverage drives the reflective film over a dark backing. On a clear `volume` the drops bend what's behind them.                                 |
| `deposit.png`   | Salt coverage for layering over another surface. The fitted sample shows salt on dark stone.                                                         |

Use `await studyMaterial("thread-door")` from [pbr.ts](pbr.ts) in the editor to get a full-resolution material with its suggested size. Its local x,z plane is centred on the image, which is mirrored past its edges. Set `wrap` on its `pbr` to put it around carved stone, or give the mesh `paper` to place it exactly. A second argument overrides the physical width and height in metres. A third caps the longest side in pixels. The lab uses 1024. Load the maps outside shape workers.

## Home and workshop

| Source                                   | Study            | Width | Mapping                                                                                        |
| ---------------------------------------- | ---------------- | ----- | ---------------------------------------------------------------------------------------------- |
| [Mended weave](mended-weave.png)         | 36               | 35 cm | Place the red repair once on a cushion or fold. Keep the stitches upright.                     |
| [Thread door](thread-door.png)           | 36               | 1.1 m | Fit the entire portrait panel to one door leaf. Keep the red thread in colour.                 |
| [Workshop binding](workshop-binding.png) | 45B              | 36 cm | Take one horizontal band at a time for case trim. Run the stitching along the edge.            |
| [Banded mineral](banded-mineral.png)     | 45B              | 18 cm | Map the bands across a polished tablet. Keep the face smooth where the mineral changes colour. |
| [Resonance bronze](resonance-bronze.png) | Resonance plates | 40 cm | Centre the turning marks on the pad. Give the brighter rubbed patches lower roughness.         |

## Transit and streets

| Source                                 | Study | Width | Mapping                                                                                                           |
| -------------------------------------- | ----- | ----- | ----------------------------------------------------------------------------------------------------------------- |
| [Shuttle webbing](shuttle-webbing.png) | 47    | 48 cm | Align the broad straps with the seat frame. Keep the fine ribs on each strap.                                     |
| [Rain trails](rain-trails.png)         | 47    | 60 cm | Read as a linear mask. White marks water, black leaves the underlying glass alone. Align the trails with gravity. |
| [Threshold drain](threshold-drain.png) | 28    | 90 cm | Run this strip along a sill or kerb. The dark slots can guide cutouts.                                            |
| [Court screen](court-screen.png)       | 46B   | 1.2 m | Apply the entire portrait mask once. White keeps the metal, black lets light through. Read as linear data.        |

## Terrain

| Source                               | Study | Width | Mapping                                                                                     |
| ------------------------------------ | ----- | ----- | ------------------------------------------------------------------------------------------- |
| [Spring terrace](spring-terrace.png) | 61    | 2 m   | Run the pale deposits horizontally across the exposed face of a ledge.                      |
| [Dry basin](dry-basin.png)           | 13    | 3 m   | Project from above. Recess the dark gaps between the plates of silt.                        |
| [Ash ice](ash-ice.png)               | 63    | 2 m   | Keep the ash bands inside the colour layer. Set transmission and surface relief separately. |

The fitted samples preserve the original aspect ratio and hue. The **Textures** switch below controls the repeated detail on the surrounding room separately.

## Coastal preset

These four square maps are wired into the Render Lab.

| Source                             | Width  | Surface                                                                                                  |
| ---------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| [Split basalt](split-basalt.png)   | 2.5 m  | Align the long fractures with the height of a wall. Use the same grain on the exposed ends of cut stone. |
| [Honed basalt](honed-basalt.png)   | 1.5 m  | Smooth paving, treads and sills. Let the geometry define the joints.                                     |
| [Brushed alloy](brushed-alloy.png) | 0.65 m | Machine panels. The fine machining marks run horizontally.                                               |
| [Salt crust](salt-crust.png)       | 1 m    | Use the pale deposits as a mask. Limit their reach with the tide height and the hollows of the stone.    |

The PNGs are the source artwork. The lab blends overlapping edges before tiling, then estimates relief and roughness from brightness. Each packed texel holds a colour multiplier in red, signed slopes in green and blue, and an additive roughness change in alpha. The salt layer uses the multiplier as a deposit mask. The renderer supplies the material tint, light and water film.

Use **Textures** under **Surfaces** in the Render Lab. For the clearest view of the crust, choose **Wet stone & wear**, switch **Wet** off and **Salt** on, then look at the right sample and the sill.
