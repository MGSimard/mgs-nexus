# Heliograph

Scene editor, path tracer and engine for Windows. Blood, C and HLSL on Direct3D 12. Needs a card with DirectX Raytracing 1.1.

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

Shaders reload on save. Changes to Blood or C need a build.

## Controls

- **Fly:** WASD, Q and E for down and up, Shift for fast, drag to look, wheel to zoom
- **Views:** 1 to 6
- **Cameras:** left and right arrows, Home for the gallery
- **Render a picture:** F5, saved in `renders/`
- **Panel:** F1
- **Play:** P
- **Pin a reference:** C

## Render without a window

```powershell
Start-Process .\Heliograph.exe '--render renders\gallery.png --camera gallery' -Wait
```

Also takes `--mode 1997`, `--with bloom,mist` and `--without glass`. It won't overwrite a picture.
