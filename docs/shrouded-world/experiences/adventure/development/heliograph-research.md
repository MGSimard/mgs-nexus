# What's still open in the renderer

**Proposals** for steps 4 and 9 of the [plan](../../../../../tools/heliograph/PLAN.md), and what would decide them.

## Editing while flying

Blood packs the scene in the background. It reuses meshes by shape and dimensions across saves. Changing a formula regenerates the affected mesh in full. The uploader compares each block with the live version and shares unchanged buffers and texture atlases. A mesh keeps its ray-tracing tree if the same triangles appear in the same order and positions. Moving an object changes the tree over the objects. A colour change leaves both levels intact unless it also changes how rays treat a cutout.

Measure file notification, packing, upload and the wait for the first visible frame separately. For a material edit, check how much time goes into packing unchanged textures. For a shape edit, compare replacing the changed vertex and index buffers with uploading only the affected ranges.

## Larger finished pictures

F5 traces a 1280 ? 720 picture at 2560 ? 1440 in one piece. The light settings are fixed at capture, so the tracer combines the groups as it goes. Only the live Cinematic view needs separate groups for relighting.

For larger pictures, measure memory before splitting the picture again. Overlapping bands used to add 20% more pixels to trace. Compare that cost with sharing the rows the denoiser needs across band boundaries.

## The denoiser

[Open Image Denoise](https://www.openimagedenoise.org/documentation.html) is the alternative to ours. Its [hardware list](https://github.com/RenderKit/oidn) includes RDNA 2, but [AMD's Windows table](https://rocm.docs.amd.com/projects/install-on-windows/en/docs-7.2/reference/system-requirements.html) marks the RX 6600 XT unsupported, so check which device it picks. Compare both on fine grooves, tiny bright marks and light through glass. A faster result that erases a clue fails.

## The ray tracer

Every ray uses inline ray tracing in compute shaders. If glass, wet stone and scattering mineral turn out much slower than plain stone, compare it with a full ray tracing pipeline or with sorting similar rays together. [Microsoft](https://devblogs.microsoft.com/directx/dxr-1-1/) and [PBRT](https://pbr-book.org/4ed/Wavefront_Rendering_on_GPUs/Mapping_Path_Tracing_to_the_GPU) explain the trade.

## What to measure

The [benchmark](../../../../../tools/heliograph/README.md#benchmark) replays fixed poses, then times the stationary gallery and a finished picture. Keep those results separate. Extend the route with an edit and a return to the same pose to measure the first frame showing the change and the slowest frame during the rebuild.
