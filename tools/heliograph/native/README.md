# Heliograph for Windows

The first Direct3D 12 preview is the **Roughness & metal** bench from the [Render Lab](../README.md). It opens at the 41 mm camera. The top row is dielectric, the bottom row metal. Roughness increases from 0.06 to 0.82 across each row.

## Build and open

Use Windows x64 with [Blood 0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30), Clang, LLD, the Visual Studio C++ build tools and a Windows SDK. The [package](package.blood) pins the compiler version. See [Blood's Windows setup](https://github.com/anomalyco/blood/blob/v0.0.30/docs/windows-bootstrap.md) for the compiler prerequisites.

From the repository root in PowerShell, build the executable once.

```powershell
Set-Location tools/heliograph/native
blood build heliograph.main --release -o Heliograph.exe
```

Open `Heliograph.exe` directly. Keep [preview.hlsl](preview.hlsl) beside it. The working directory can be anywhere.

| Control    | Action                               |
| ---------- | ------------------------------------ |
| Left drag  | Look around                          |
| W, A, S, D | Fly forward, left, back or right     |
| Q, E       | Descend or climb                     |
| Shift      | Fly five times faster                |
| Wheel      | Change focal length                  |
| Home       | Restore the starting camera and lens |
| Escape     | Close the window                     |

Save an edit to `preview.hlsl` with the window open. A successful compile replaces the shader and leaves the camera where it was. If **Shader error** appears in the title, the last working shader stays in use. Compiler messages go to the Windows debugger and standard error. Save a correction to try again. Changes to the Blood or C source need a rebuild.

## Render without a window

From the native folder, use a new output name in an existing directory.

```powershell
New-Item -ItemType Directory -Force ..\renders | Out-Null
$render = Start-Process -FilePath .\Heliograph.exe -ArgumentList '--render ..\renders\finish.png' -WindowStyle Hidden -Wait -PassThru
$render.ExitCode
```

This renders the starting camera at 1280 × 720 on the GPU. It creates no window or swap chain. Exit code 0 means the PNG was written. The renderer refuses to overwrite a file.

## How the preview works

- [The bench](src/bench.blood) uses the dimensions, finishes and local coordinates of the [lab fixtures](../src/world/lab/fixtures.ts). [The meshes](src/mesh.blood) are a sphere and a cube. All the samples and slabs share them.
- [The camera](src/main.blood) uses metres, Z up, a 36 mm film width and a starting view along positive Y, pitched down three degrees.
- [The Windows host](win/window.c) handles the window, input, shader changes and command line. [Direct3D 12](win/d3d12.c) draws the same two groups of instances to either the window or an offscreen texture. [The PNG writer](win/png.c) uses Windows Imaging Component.
- [The preview shader](preview.hlsl) estimates the softbox reflection, studio fill and contact shadows during rasterization. Use the full Render Lab for Cinematic lighting, the light desk, EXR layers and MCP.
