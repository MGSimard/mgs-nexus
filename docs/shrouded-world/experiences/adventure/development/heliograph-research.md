# What's still open in the renderer

**Proposals.** What [Heliograph](../../../../../tools/heliograph/README.md) could do next, and what would decide it. Nothing here is settled.

## Editing while flying

Shaders already reload on save without stopping flight. Materials, shapes and placements need a rebuild and a restart. To make those live too:

1. Build the changed part on another thread. Keep showing the old scene, and keep it if the edit fails.
2. Swap everything that changed between two frames, so no picture mixes old and new.
3. Free the old scene once the card has finished with it. A finished picture that's halfway through still needs the scene it started with.

| Edit                          | What the card has to rebuild                       |
| ----------------------------- | -------------------------------------------------- |
| A material's values           | Nothing                                            |
| Move, add or remove an object | The tree over all objects                          |
| A shape with the same corners | That shape's tree can be updated, then the top one |
| Stone that's carved again     | That shape's tree from scratch, then the top one   |

## Larger finished pictures

A 1280 × 720 picture is traced at twice the size in three overlapping bands, which take about 440 MiB in total. In one piece it took about 1.5 GB, spilled out of the card's memory and made cleaning take six seconds.

The overlap adds 20% more pixels to trace, and smaller bands add more. For larger pictures, compare that with tracing every pixel once and lending the denoiser the rows it needs from the band next to it.

## The denoiser

[Open Image Denoise](https://www.openimagedenoise.org/documentation.html) is the alternative to ours. Its [hardware list](https://github.com/RenderKit/oidn) includes RDNA 2, but [AMD's Windows table](https://rocm.docs.amd.com/projects/install-on-windows/en/docs-7.2/reference/system-requirements.html) marks the RX 6600 XT unsupported, so check which device it picks. Compare both on fine grooves, tiny bright marks and light through glass. A faster result that erases a clue fails.

## The ray tracer

Every ray uses inline ray tracing in compute shaders. If glass, wet stone and scattering mineral turn out much slower than plain stone, compare it with a full ray tracing pipeline or with sorting similar rays together. [Microsoft](https://devblogs.microsoft.com/directx/dxr-1-1/) and [PBRT](https://pbr-book.org/4ed/Wavefront_Rendering_on_GPUs/Mapping_Path_Tracing_to_the_GPU) explain the trade.

## What to measure

Record a route through a representative level as camera poses over time, with a stop, an edit and a return. Key presses won't replay the same way after a stall. Report the slowest frames as well as the median, because an average hides a pause. The same route works for comparing Vulkan later.
