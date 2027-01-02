# Heliograph

Scene editor, path tracer and engine for Windows. Blood, C and HLSL on Direct3D 12. Needs a card with DirectX Raytracing 1.1.

What we build next is in the [plan](PLAN.md).

## Build and open

Needs [Blood 0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30) and [its Windows prerequisites](https://github.com/anomalyco/blood/blob/v0.0.30/docs/windows-bootstrap.md). From this folder:

```powershell
blood build heliograph.main --release -o Heliograph.exe
.\Heliograph.exe
```

On a fresh clone, copy the shader compiler in first:

```powershell
New-Item -ItemType Directory -Force target
Copy-Item "${env:ProgramFiles(x86)}\Windows Kits\10\Redist\D3D\x64\dx*.dll" target
```

Save a [Helio file](lab/lab.helio), texture or shader to see the change while you fly. If a scene edit fails, the window shows the error and keeps the last good scene. Fix the file and save again. Changes to Blood or C need a build.

## Controls

- **Fly:** WASD, Q and E for down and up, Shift for fast, drag to look, wheel to zoom
- **Views:** 1 to 6
- **Cameras:** left and right arrows, Home for the gallery
- **Render a picture:** F5, saved in `renders/`
- **Benchmark:** F9
- **Panel:** F1
- **Play:** P
- **Pin a reference:** C

## Edit a scene

Click an object, then press **Enter** or choose **Edit object**. Position is in metres and rotation in degrees, both in world coordinates. Box sizes follow the box's own axes. **Ctrl+D** copies the selection, **Delete** removes it and **Ctrl+Z** undoes the last scene edit.

**Add box** and **Add light** start two metres ahead of the camera. Save writes to the open project's root Helio file. An `edit` block names one object or mark, even in a repeat. Undo lasts until you close Heliograph or change that file outside it.

## Marks

The spill over the [courtyard's](lab/courtyard.helio) stone steps is one mark. Choose **Cut stone steps** in the panel, click the spill, press **Enter** and change **Depth** to see how far it reaches. Turn on **Through** to paint what the steps shelter too.

Click a surface and choose **Add mark**. **Shape** lists a rectangle, a circle and every outline and picture in the scene. The orange outline shows the selected mark's volume. **Shift-drag** moves it. Click a mark to select the top layer or **Ctrl-click** to select the object underneath. **Prev** and **Next** reach hidden marks and holes. **Bring to front** and **Send to back** change layer order. Copy, delete and undo use the same keys as objects.

```helio
outline splash { file "spill.svg" }
mark spill {
    shape splash
    at -0.16m 50mm 0.74m
    from 0 -0.6 1
    size 1.2m 0.9m
    depth 1.3m
    angle 83deg
    soft 6mm
    amount 0.72 + noise(34mm) * 0.25 + hollow * 0.2
    material { color 0.24 0.012 0.005; wetness 0.92; roughness 0.23 }
}
```

- **Projection.** `from` points towards the source. Use `front` (the default), `back`, `left`, `right`, `top`, `bottom` or three numbers. One `turn` angle spins the mark. Three angles orient it from face up, in place of `from`. The box starts at most 10 cm in front of `at` and reaches `depth` behind it, so start a mark that covers several heights above the tallest one. The default depth is 15 cm. Paint fades out at `angle`, by default 60 degrees from head-on.
- **Surfaces.** The first solid surface blocks the ones behind it unless you set `through yes`. Use `on` to name the objects or places that take paint and `except` to leave some out. With one object, `at` takes local coordinates or two offsets from the centre of the chosen face. Moving an object with an `edit` carries its share of the paint with it.
- **Curves.** Use `on column` with `around z` to wrap a band. Two offsets give distance around the axis and height. Set `radius` or let the mesh supply it. Use `follow` on one object to measure along its surface.
- **Shapes.** Use `rectangle`, `round`, a stroke such as `line([0 0, 1m 0], 5mm)`, a named outline or a texture such as `texture seal { picture "seal.png" }`. Outlines take a list of `points` or an SVG file. Use `part "leaf"` to pick an SVG element by ID. A list such as `shape [bar, notch, notch]` sets several outlines in a row. One length for `size` sets the width and keeps the proportions.
- **Finish.** Choose a named material or write only the channels you want to change inside `material { ... }`. A glowing mark needs a light desk `group`. Use `soft` for a feathered edge and `amount` for coverage from 0 to 1. It can depend on `x`, `y`, `depth`, `height`, `facing`, `hollow`, `exposed`, noise and distance inside an outline (`edge`). Use `fresh` to show the mark over existing dust.
- **Relief.** `carve 2mm` shades a groove and a negative value raises it. For real geometry, use `cut 2mm` for a recess or `punch` for a hole. All physical cuts on one object must share a flat face of an unbevelled box or wall, or the left or right face of a plate.
- **Visibility.** `shown` takes a Helio expression. With `let arrived = no` at the top of the file, `shown arrived` hides a mark until you change it to `yes`. An edit such as `edit { target "spill"; shown no }` hides a mark without losing its settings.

## Sounds

Open **Sounds** in the panel and click one to hear it. Click it again to start it over. Switch between **Clean** and **1993** at any moment and the sound carries on from the same point. Ambience repeats until you press **Stop**. **Loop effects and music** repeats the rest.

| Version | Sound                                                            |
| ------- | ---------------------------------------------------------------- |
| Clean   | 48 kHz stereo                                                    |
| 1993    | 11.025 kHz, 8-bit mono, made from the clean version and its echo |

Blood makes every sound in code when you first open the section. There are no audio files, and the same seed gives the same sound every time. Never add downloaded audio, sample libraries or recorded room echoes.

To add a sound, write a function that returns a `Take` and list it in [library.blood](src/sound/library.blood).

- [Mechanisms and steps](src/sound/actions.blood) hit and scrape [bars and slabs](src/sound/tone.blood) that ring.
- [Ambience](src/sound/places.blood) has a room, wind, rain and a dripping cave. The end of each loop runs into its start.
- [Tide chamber](src/sound/music.blood) is 24 seconds of air in pipes and struck bars.
- [Echoes](src/sound/echo.blood) come from a room's size and how long it rings at low, middle and high pitches.

## Shape formulas

Open the [arch scene](lab/arch.helio) with `.\Heliograph.exe lab\arch.helio`. Change `opening` from `3m` to `4m` and save while flying.

```helio
let opening = 3m
let wall = wall(9m, 0.8m, 6.5m)
object gateway {
    shape wall - arch(opening, 5m)
    material { color 0.62 0.46 0.31 }
}
```

A wall takes width, depth and height. Subtracting an arch cuts through it from the bottom. Height includes the semicircle. Use `offset: 0.5m` to shift the opening right. A plain box also works as the wall.

`stairs(4.4m, 2.8m, 1.2m, steps: 8)` climbs along local +Y. The dimensions are total width, run and rise. Both shapes are centred on their bounding boxes.

The packer caches meshes in `target/meshes/`. It looks for LLVM in Scoop's `llvm` installation or at the DLL path in `HELIOGRAPH_LLVM`. LLVM works out the height of each step. Without it, Blood does.

## Boolean modelling

Open the [arcade](lab/booleans.helio) with `.\Heliograph.exe lab\booleans.helio`. Change `bay` to move the arches, windows and lanterns together. Change `k` to redraw the bronze lattice.

```helio
let body = wall(8m, 0.6m, 6m)
let window = translate(box(1m, 1m, 2m), 2.6m, 0, 0.5m)
object facade {
    shape body - arch(3m, 5m) - window
    material { color 0.62 0.46 0.31 }
}
```

Use spaces around subtraction. `*` binds before `+` and `-`. In a shape formula, `repeat` makes one solid with one material. The `repeat i from ...` statement makes separately editable objects.

| Formula                          | Result                                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `a + b`, `union(a, b, c)`        | Everything inside any operand                                                                   |
| `a - b`, `difference(a, b, c)`   | The first solid with the others cut away                                                        |
| `a * b`, `intersection(a, b, c)` | The volume shared by all operands                                                               |
| `smooth_union(a, b, 8cm)`        | Blended join. The same radius argument works with `smooth_difference` and `smooth_intersection` |
| `offset(a, 2cm)`                 | Expand the surface. Negative lengths shrink it                                                  |
| `shell(a, 6cm)`                  | Keep a layer inside the original surface                                                        |
| `translate(a, 1m, 0, 0)`         | Move along local X                                                                              |
| `rotate(a, 90deg, 0, 0)`         | Rotate around the origin in X, Y, Z order. One angle turns around Z                             |
| `scale(a, 2, 1, 1)`              | Stretch along X. One factor scales uniformly                                                    |
| `repeat(a, 3, 2m, 0, 0)`         | Three copies including the original, spaced 2 m apart                                           |
| `detail(a, 1cm)`                 | Request finer sampling for a [sampled shape](#exact-and-sampled-shapes)                         |

Operands include boxes, walls, stairs, balls, cylinders and fields. `cylinder(radius, height)` stands along Z. For a movable or repeated arch cutter, give it a finite depth with `arch(2m, 3m, depth: 1m)`. This centres it like a box. Without depth, subtract it directly from a wall to start at the floor.

`field(2m, 2m, 2m, x*x + y*y + z*z - 0.64)` keeps negative values inside a centred 2 m box. Coordinates are in metres. The expression accepts numbers, numeric bindings, arithmetic, division by constants, `abs`, `min`, `max`, `length(x, y)`, `sin`, `cos` and `noise(x, y, z)`. Angles inside the expression use radians and `deg` literals convert automatically. A field has room for 64 inputs and operations.

### Exact and sampled shapes

When every cut goes straight through in the same direction, such as arches and round windows in a wall, Heliograph solves the outline flat and pushes it through the wall. Flat faces stay flat and circles stay within 0.25 mm of round. Cutters can overlap, touch or split the wall, and the whole shape can be rotated or scaled. Boxes without a bevel, walls, stairs, cylinders and arches all work this way.

Everything else is sampled on a grid: balls, fields, blends, shells, offsets, bevelled boxes, cuts that stop partway and cuts in more than one direction. A cylinder sets the grid size from its radius, even when repeated across a long wall. The grid gets finer where two surfaces meet in an edge of less than 110 degrees, and the sharpest edges get the finest grid.

The grid can't be finer than 1/512 of the longest side, and Heliograph widens it when a shape takes too much memory. Small features can then disappear. `inspect_scene` gives the detail of each sampled shape. `build_scene` and `edit_scene` name the shapes that came out coarser than asked, so you can split them or ask for less. Shell thickness and blend radii are approximate on stretched shapes and arbitrary fields.

## Render without a window

```powershell
Start-Process .\Heliograph.exe '--render renders\gallery.png --camera gallery' -Wait
```

Also takes `--mode 1997`, `--with bloom,mist` and `--without fog`. It won't overwrite a picture.

## Projects and agents

From this folder, run `.\Heliograph.exe lab\lab.helio` to open a project. Put `build` or `render` before the path to compile into `target/` or save a PNG in `renders/`. Helio resolves `use`, SVG outlines and `picture` beside the source file. Pictures also fall back to Heliograph's `textures/` folder, where the other textures live.

For a local MCP client, use the absolute path to `Heliograph.exe` as the command, `mcp` as its only argument and stdio as the transport. The session starts on the lab.

- `open_project` takes a `path` and reports whether the same project is open in the editor.
- `inspect_scene` lists cameras, materials, mark shapes, marks in layer order, object bounds in metres and the detail of sampled shapes. `filter` narrows the object and mark names.
- `edit_scene` appends `helio` statements to the root file after compiling the proposed change. It refuses to replace a root that changed during compilation. These are external saves, outside the window's undo history.
- `build_scene` compiles from disk and asks the open editor to reload in the background.
- `render_view` returns a PNG and its path. Pass a `camera` or an `object` and `side` (front, right, back, left, top or bottom). All six views work as `mode`. The default is Textured. The camera frames the object in place, so walls can block the view.

## Benchmark

**F9** clears the pinned reference and flies 495 fixed poses at 2560 × 1440 around the gallery, shore and court. It uses the current view, switching to Textured for flight if you started in Cinematic. It then times the stationary Cinematic preview and a 48-sample gallery PNG before returning to your camera.

For an offscreen run, use `Start-Process .\Heliograph.exe '--benchmark' -Wait`. Add a view name to change the default from Textured. Use `--flight` instead of `--benchmark` to skip the stills, or `--flight --baseline` to compare ray-traced Textured flight.

Reports in `renders/` exclude 30 warm-up frames. Compare runs with the same scene and view. Offscreen timings exclude presentation to the monitor.
