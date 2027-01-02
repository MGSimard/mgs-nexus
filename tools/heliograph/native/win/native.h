#pragma once

#include <windows.h>
#include <limits.h>
#include <stdint.h>
#include <stdbool.h>
#include <string.h>
#include <wchar.h>

// Keep the flat C layouts in sync with the @repr(C) structures in src/.
typedef struct {
    float seconds, forward, right, climb, drag_x, drag_y, wheel;
    uint32_t fast, reset;
} Motion;

typedef struct {
    float x, y, z, focal;
    float right_x, right_y, forward_x, forward_y, forward_z;
} View;

typedef struct { float position[3], normal[3]; } Vertex;
typedef struct { float center_rough[4], size_metal[4], color_glow[4]; } Instance;
typedef struct {
    const Vertex *mesh;
    size_t vertices;
    UINT sphere_vertices;
    const Instance *objects;
    size_t count;
    UINT spheres;
} Scene;

HRESULT gpu_open(HWND window, const Scene *scene, const wchar_t *shader);
HRESULT gpu_reload(const wchar_t *shader);
HRESULT gpu_draw(const View *view, UINT width, UINT height, const wchar_t *output);
void gpu_close(void);
HRESULT save_png(const wchar_t *path, UINT width, UINT height, UINT pitch, BYTE *pixels);
